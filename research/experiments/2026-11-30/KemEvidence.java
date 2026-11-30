import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.spec.NamedParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.HexFormat;
import javax.crypto.KEM;

/** Corretto 25 fixture. No keys, ciphertexts, shared secrets, or identities are logged. */
public class KemEvidence {
    private static final String FAMILY = "ML-KEM";
    private static final String PREFIX = "6086480165030404";

    // Narrow DER reader for locally generated SPKI; not a generic external-input parser.
    private static final class Der {
        private final byte[] bytes;
        private int pos;
        Der(byte[] bytes) { this.bytes = bytes; }
        byte[] take(int tag) {
            if (pos + 2 > bytes.length || (bytes[pos++] & 255) != tag)
                throw new IllegalArgumentException("DER tag");
            int n = bytes[pos++] & 255;
            if (n > 127) {
                int count = n & 127;
                if (count < 1 || count > 2 || pos + count > bytes.length)
                    throw new IllegalArgumentException("DER length");
                n = 0;
                for (int i = 0; i < count; i++) n = n * 256 + (bytes[pos++] & 255);
            }
            if (n > bytes.length - pos) throw new IllegalArgumentException("DER bounds");
            byte[] out = Arrays.copyOfRange(bytes, pos, pos + n);
            pos += n;
            return out;
        }
        void exhausted() {
            if (pos != bytes.length) throw new IllegalArgumentException("trailing fields");
        }
    }

    private static String spkiOid(PublicKey key) {
        var outer = new Der(key.getEncoded());
        var spki = new Der(outer.take(48));
        outer.exhausted();
        var info = new Der(spki.take(48));
        String oid = HexFormat.of().formatHex(info.take(6));
        info.exhausted(); // RFC 9935 requires absent AlgorithmIdentifier.parameters
        spki.take(3);
        spki.exhausted();
        return switch (oid) {
            case PREFIX + "01" -> "2.16.840.1.101.3.4.4.1";
            case PREFIX + "02" -> "2.16.840.1.101.3.4.4.2";
            case PREFIX + "03" -> "2.16.840.1.101.3.4.4.3";
            default -> throw new IllegalArgumentException("unexpected ML-KEM OID");
        };
    }

    private static void run(String requested, int expectedId, int expectedCt, boolean execute)
        throws Exception {
        var generator = KeyPairGenerator.getInstance(FAMILY);
        if (!requested.equals("default")) generator.initialize(new NamedParameterSpec(requested));
        var pair = generator.generateKeyPair();
        var factory = KeyFactory.getInstance(FAMILY);
        var imported = factory.generatePublic(new X509EncodedKeySpec(pair.getPublic().getEncoded()));
        var oid = spkiOid(imported);
        if (!oid.equals(spkiOid(pair.getPublic()))) throw new AssertionError("import changed OID");
        if (expectedId != 0 && !oid.endsWith("." + expectedId)) throw new AssertionError("wrong OID");
        if (!imported.getAlgorithm().equals(FAMILY)) throw new AssertionError("unexpected key family");

        String params = imported.getParams() instanceof NamedParameterSpec spec ? spec.getName() : "unavailable";
        System.out.printf("request=%s keygen=%s keyfactory=%s key=%s key_params=%s oid=%s ",
            requested, generator.getProvider().getName(), factory.getProvider().getName(),
            imported.getAlgorithm(), params, oid);
        if (!execute) {
            System.out.println("kem=not_invoked");
            return;
        }
        var kem = KEM.getInstance(FAMILY);
        var enc = kem.newEncapsulator(imported);
        var dec = kem.newDecapsulator(pair.getPrivate());
        var out = enc.encapsulate();
        var secret = dec.decapsulate(out.encapsulation());
        var left = out.key().getEncoded();
        var right = secret.getEncoded();
        int ctBytes = out.encapsulation().length;
        boolean equal = MessageDigest.isEqual(left, right);
        if (!equal || left.length != 32 || (expectedCt != 0 && ctBytes != expectedCt))
            throw new AssertionError("incorrect encapsulation result");
        System.out.printf("kem=completed enc=%s dec=%s ct_bytes=%d ss_bytes=%d match=%s%n",
            enc.providerName(), dec.providerName(), ctBytes, left.length, equal);
    }

    public static void main(String[] args) throws Exception {
        System.out.printf("runtime=%s vendor=%s os=%s arch=%s%n",
            Runtime.version(), System.getProperty("java.vendor"), System.getProperty("os.name"),
            System.getProperty("os.arch"));
        run("ML-KEM-512", 1, 768, true);
        run("ML-KEM-768", 2, 1088, true);
        run("ML-KEM-1024", 3, 1568, true);
        run("default", 0, 0, true);
        run("ML-KEM-768", 2, 0, false);
    }
}
