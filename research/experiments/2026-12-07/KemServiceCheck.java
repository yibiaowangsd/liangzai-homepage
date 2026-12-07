import javax.crypto.KEM;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.spec.NamedParameterSpec;

class KemServiceCheck {
    public static void main(String[] args) throws Exception {
        var generator = KeyPairGenerator.getInstance("ML-KEM", "SunJCE");
        generator.initialize(new NamedParameterSpec("ML-KEM-768"));
        var kp = generator.generateKeyPair();
        var kem = KEM.getInstance("ML-KEM", "SunJCE");
        var enc = kem.newEncapsulator(kp.getPublic());
        var result = enc.encapsulate();
        var dec = kem.newDecapsulator(kp.getPrivate());
        boolean match = MessageDigest.isEqual(result.key().getEncoded(),
                dec.decapsulate(result.encapsulation()).getEncoded());
        if (!match || result.encapsulation().length != 1088) throw new AssertionError("ML-KEM-768");
        System.out.printf("%s %s provider=%s ct=%d match=%b%n",
                System.getProperty("java.vendor"), System.getProperty("java.runtime.version"),
                enc.providerName(), result.encapsulation().length, match);
    }
}
