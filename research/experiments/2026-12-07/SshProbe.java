import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import org.apache.sshd.common.config.keys.PublicKeyEntry;
import org.apache.sshd.common.config.keys.KeyUtils;
import org.apache.sshd.common.keyprovider.KeyPairProvider;
import org.apache.sshd.common.kex.KexProposalOption;
import org.apache.sshd.common.session.*;
import org.apache.sshd.server.*;
import org.apache.sshd.server.auth.pubkey.UserAuthPublicKeyFactory;
import org.apache.sshd.server.channel.ChannelSession;
import org.apache.sshd.server.command.Command;

class SshProbe {
  static final String MARKER = "PQC-SSH-LOOPBACK-OK";
  public static void main(String[] args) throws Exception {
    Path dir = Path.of(args[0]);
    var authorized = PublicKeyEntry.parsePublicKeyEntry(Files.readString(dir.resolve("client.pub")).trim());
    SshServer server = SshServer.setUpDefaultServer();
    server.setHost("127.0.0.1");
    server.setPort(0);
    var gen = KeyPairGenerator.getInstance("EC", "SunEC");
    gen.initialize(new ECGenParameterSpec("secp256r1"));
    var host = gen.generateKeyPair();
    server.setKeyPairProvider(KeyPairProvider.wrap(host));
    server.setUserAuthFactories(List.of(UserAuthPublicKeyFactory.INSTANCE));
    server.setPublickeyAuthenticator((name, offered, session) ->
        name.equals("loopback-probe") && PublicKeyEntry.toString(offered).equals(authorized.toString().split(" ",3)[0] + " " + authorized.toString().split(" ",3)[1]));
    server.setCommandFactory((channel, command) -> new Command() {
      private OutputStream out;
      private ExitCallback exit;
      public void setInputStream(InputStream i) {}
      public void setOutputStream(OutputStream o) {out=o;}
      public void setErrorStream(OutputStream e) {}
      public void setExitCallback(ExitCallback cb) {exit=cb;}
      public void start(ChannelSession c, Environment e) throws IOException {
        if (!MARKER.equals(command)) { exit.onExit(126); return; }
        out.write((MARKER + "\n").getBytes(StandardCharsets.US_ASCII));
        out.flush();
        exit.onExit(0);
      }
      public void destroy(ChannelSession c) {}
    });
    server.addSessionListener(new SessionListener() {
      public void sessionNegotiationStart(Session session, Map<KexProposalOption,String> client, Map<KexProposalOption,String> server) {
        System.out.println("SERVER_OFFER " + server.get(KexProposalOption.ALGORITHMS));
        System.out.println("CLIENT_OFFER " + client.get(KexProposalOption.ALGORITHMS));
      }
      public void sessionEvent(Session session, Event event) {
        if (event == Event.KeyEstablished || event == Event.Authenticated)
          System.out.println(event.name() + " " + session.getNegotiatedKexParameter(KexProposalOption.ALGORITHMS));
      }
    });
    server.start();
    int port = ((InetSocketAddress)server.getBoundAddresses().iterator().next()).getPort();
    Files.writeString(dir.resolve("known_hosts"), "[127.0.0.1]:"+port+" "+PublicKeyEntry.toString(host.getPublic())+"\n");
    Files.writeString(dir.resolve("port.tmp"), Integer.toString(port));
    Files.move(dir.resolve("port.tmp"), dir.resolve("port"), StandardCopyOption.ATOMIC_MOVE);
    try { new java.util.concurrent.CountDownLatch(1).await(); } finally { server.stop(true); }
  }
}
