import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLException;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLServerSocket;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManagerFactory;
import jdk.jfr.FlightRecorder;
import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordingFile;

public class Observe {
    static final String HYBRID = "X25519MLKEM768", CLASSIC = "x25519";
    static final String EVENT = "jdk.TLSHandshake";
    static final String SUITE = "TLS_AES_128_GCM_SHA256";
    static void require(boolean condition, String reason) {
        if (!condition) throw new IllegalStateException(reason);
    }
    static SSLContext server(Path keyFile) throws Exception {
        char[] password = "synthetic-only".toCharArray();
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = Files.newInputStream(keyFile)) { ks.load(in, password); }
        KeyManagerFactory km = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        km.init(ks, password);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(km.getKeyManagers(), null, null);
        return ctx;
    }
    static SSLContext client(Path certFile) throws Exception {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        try (InputStream in = Files.newInputStream(certFile)) {
            ks.setCertificateEntry("isolated", CertificateFactory.getInstance("X.509").generateCertificate(in));
        }
        TrustManagerFactory tm = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        tm.init(ks);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(null, tm.getTrustManagers(), null);
        return ctx;
    }
    static SSLParameters params(String... groups) {
        SSLParameters p = new SSLParameters(new String[]{SUITE}, new String[]{"TLSv1.3"});
        p.setNamedGroups(groups);
        return p;
    }
    public static void main(String[] args) throws Exception {
        require(args.length == 4, "case, server keystore, trusted cert, private JFR output needed");
        String scenario = args[0];
        require(scenario.equals("hybrid") || scenario.equals("classic") || scenario.equals("strict"), "case");
        boolean strict = scenario.equals("strict");
        var ctx = server(Path.of(args[1]));
        var cc = client(Path.of(args[2]));
        boolean jfrAvailable = FlightRecorder.isAvailable();
        var eventType = jfrAvailable ? FlightRecorder.getFlightRecorder().getEventTypes().stream()
              .filter(e -> EVENT.equals(e.getName())).findFirst().orElse(null) : null;
        boolean field = eventType != null && eventType.getField("namedGroup") != null;
        var builtin = jfrAvailable ? jdk.jfr.Configuration.getConfiguration("default") : null;
        Path jfr = Path.of(args[3]);
        var loopback = InetAddress.getByName("127.0.0.1");
        boolean success;
        String clientError = "-";
        try (var rec = jfrAvailable ? new Recording() : null; var executor = Executors.newSingleThreadExecutor();
             var listener = (SSLServerSocket)ctx.getServerSocketFactory().createServerSocket()) {
            if (rec != null && eventType != null) rec.enable(EVENT).withThreshold(Duration.ZERO);
            listener.setSoTimeout(5000);
            listener.setSSLParameters(params(scenario.equals("hybrid") ? HYBRID : CLASSIC));
            listener.bind(new InetSocketAddress(loopback, 0), 1);
            if (rec != null) rec.start();
            var reply = executor.submit(() -> {
                try (var ss = (SSLSocket)listener.accept()) {
                    ss.setSoTimeout(5000);
                    ss.startHandshake();
                    require(SUITE.equals(ss.getSession().getCipherSuite()), "server suite");
                    ss.getOutputStream().write('Z');
                    ss.getOutputStream().flush();
                    return "-";
                } catch (SSLException rejected) { return rejected.getClass().getSimpleName(); }
            });
            try (var cs = (SSLSocket)cc.getSocketFactory().createSocket("127.0.0.1", listener.getLocalPort())) {
                cs.setSoTimeout(5000);
                var p = strict ? params(HYBRID) : params(HYBRID, CLASSIC);
                p.setEndpointIdentificationAlgorithm("HTTPS");
                cs.setSSLParameters(p);
                try {
                    cs.startHandshake();
                    require(SUITE.equals(cs.getSession().getCipherSuite()), "client suite");
                    require(cs.getInputStream().read() == 'Z', "application byte");
                    success = true;
                } catch (SSLException rejected) { success = false; clientError = rejected.getClass().getSimpleName(); }
            }
            String serverError = reply.get(6, TimeUnit.SECONDS);
            require(success == serverError.equals("-"), "endpoint outcomes disagree");
            if (!success) System.out.printf("rejected client=%s server=%s%n", clientError, serverError);
            if (rec != null) { rec.stop(); rec.dump(jfr); }
        }
        require(success != strict, "unexpected handshake outcome");
        var completed = (jfrAvailable ? RecordingFile.readAllEvents(jfr) : java.util.List.<jdk.jfr.consumer.RecordedEvent>of()).stream()
              .filter(e -> EVENT.equals(e.getEventType().getName())).toList();
        if (field) require(completed.size() == (success ? 2 : 0), "unexpected completion event count: " + completed.size());
        var groups = new ArrayList<String>();
        for (var e : completed) {
            require("TLSv1.3".equals(e.getString("protocolVersion")), "JFR protocol");
            groups.add(field ? e.getString("namedGroup") : "<absent-field>");
        }
        if (success && field) for (String g : groups)
            require((scenario.equals("hybrid") ? HYBRID : CLASSIC).equalsIgnoreCase(g), "wrong group");
        System.out.printf("version=%s vendor=%s provider=%s case=%s handshake=%s jfrAvailable=%s jfrEventDefined=%s defaultEnabled=%s namedGroupField=%s completedJfr=%d groups=%s%n",
              Runtime.version(), System.getProperty("java.vendor"), cc.getProvider().getName(),
              scenario, success, jfrAvailable, eventType != null, builtin == null ? "<unavailable>" : builtin.getSettings().get(EVENT+"#enabled"), field, completed.size(), groups);
    }
}
