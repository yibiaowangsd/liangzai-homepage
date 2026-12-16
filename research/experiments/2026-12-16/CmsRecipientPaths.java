import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.MGF1ParameterSpec;
import java.util.*;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import org.bouncycastle.asn1.ASN1ObjectIdentifier;
import org.bouncycastle.asn1.cms.*;
import org.bouncycastle.asn1.x509.AlgorithmIdentifier;
import org.bouncycastle.asn1.nist.NISTObjectIdentifiers;
import org.bouncycastle.cms.*;
import org.bouncycastle.cms.jcajce.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.operator.OutputAEADEncryptor;
import org.bouncycastle.operator.jcajce.JceAsymmetricKeyWrapper;

class CmsRecipientPaths {
    static final Provider BC = new BouncyCastleProvider();
    static final byte[] MSG = "public synthetic fixture".getBytes(StandardCharsets.UTF_8);
    static final byte[] P = {1}, R = {2};
    static final String KEM768 = "2.16.840.1.101.3.4.4.2";
    static final String HKDF256 = "1.2.840.113549.1.9.16.3.28";
    static final String OAEP = "1.2.840.113549.1.1.7";

    static void require(boolean ok, String why) {
        if (!ok) throw new AssertionError(why);
    }

    static byte[] make(KeyPair pq, KeyPair rsa, boolean explicitHkdf) throws Exception {
        var g = new CMSAuthEnvelopedDataGenerator();
        if (pq != null) {
            var recipient = new JceKEMRecipientInfoGenerator(
                P, pq.getPublic(), NISTObjectIdentifiers.id_aes256_wrap).setProvider(BC);
            if (explicitHkdf)
                recipient.setKDF(new AlgorithmIdentifier(new ASN1ObjectIdentifier(HKDF256)));
            g.addRecipientInfoGenerator(recipient);
        }
        if (rsa != null) {
            var oaep = new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256,
                PSource.PSpecified.DEFAULT);
            var wrapper = new JceAsymmetricKeyWrapper(oaep, rsa.getPublic()).setProvider(BC);
            g.addRecipientInfoGenerator(new JceKeyTransRecipientInfoGenerator(R, wrapper).setProvider(BC));
        }
        var enc = new JceCMSContentEncryptorBuilder(CMSAlgorithm.AES256_GCM).setProvider(BC);
        return g.generate(new CMSProcessableByteArray(MSG), (OutputAEADEncryptor) enc.build())
            .toASN1Structure().getEncoded("DER");
    }

    static int read(byte[] der, KeyPair pq, KeyPair rsa, boolean hasPq, boolean hasRsa, boolean explicitHkdf)
        throws Exception {
        var cms = new CMSAuthEnvelopedData(der);
        var asn1 = AuthEnvelopedData.getInstance(cms.toASN1Structure().getContent());
        var cipher = asn1.getAuthEncryptedContentInfo().getEncryptedContent().getOctets();
        require(cipher.length == MSG.length, "unexpected payload size");
        require(cms.getMac().length == 16, "unexpected tag size");
        require(CMSAlgorithm.AES256_GCM.getId().equals(cms.getEncryptionAlgOID()), "content algorithm");
        var infos = cms.getRecipientInfos();
        var p = infos.get(new KEMRecipientId(P));
        var r = infos.get(new KeyTransRecipientId(R));
        require((p != null) == hasPq && (r != null) == hasRsa, "recipient presence");
        require(infos.size() == (hasPq ? 1 : 0) + (hasRsa ? 1 : 0), "extra recipient");
        int kemRows = 0;
        for (var ri : asn1.getRecipientInfos()) {
            var choice = RecipientInfo.getInstance(ri).getInfo();
            if (choice instanceof OtherRecipientInfo other) {
                var k = KEMRecipientInfo.getInstance(other.getValue());
                require("1.2.840.113549.1.9.16.13.3".equals(other.getType().getId()), "ORI type");
                if (explicitHkdf) {
                    require(HKDF256.equals(k.getKdf().getAlgorithm().getId()) &&
                        k.getKdf().getParameters() == null, "HKDF OID or params");
                } else {
                    require("1.3.133.16.840.9.44.1.2".equals(k.getKdf().getAlgorithm().getId()),
                        "default KDF OID");
                }
                require(NISTObjectIdentifiers.id_aes256_wrap.equals(k.getWrap().getAlgorithm()), "wrap");
                require(k.getKekLength() == 32 && k.getKemct().getOctets().length == 1088 &&
                    k.getEncryptedKey().getOctets().length == 40, "KEM/wrap sizes");
                kemRows++;
            }
        }
        require(kemRows == (hasPq ? 1 : 0), "KEM rows");
        if (p != null) {
            require(KEM768.equals(p.getKeyEncryptionAlgOID()), "KEM algorithm");
            var keyOnly = new JceKEMAuthEnvelopedRecipient(pq.getPrivate()).setProvider(BC);
            require(Arrays.equals(MSG, p.getContent(keyOnly)), "KEM route changed plaintext");
        }
        if (r != null) {
            require(OAEP.equals(r.getKeyEncryptionAlgOID()), "RSA algorithm");
            var keyOnly = new JceKeyTransAuthEnvelopedRecipient(rsa.getPrivate()).setProvider(BC);
            require(Arrays.equals(MSG, r.getContent(keyOnly)), "RSA route changed plaintext");
        }
        return cipher.length;
    }

    public static void main(String[] args) throws Exception {
        System.out.println("java=" + Runtime.version() + " provider=" + BC.getVersionStr());
        var kem = KeyPairGenerator.getInstance("ML-KEM-768", BC);
        var rsaGen = KeyPairGenerator.getInstance("RSA", BC);
        rsaGen.initialize(2048);
        for (int i = 1; i <= 6; i++) {
            var pq = kem.generateKeyPair();
            var rsa = rsaGen.generateKeyPair();
            byte[] oldOnly = make(null, rsa, true), newOnly = make(pq, null, true), dual = make(pq, rsa, true);
            int ct = read(dual, pq, rsa, true, true, true);
            require(read(oldOnly, null, rsa, false, true, true) == ct &&
                read(newOnly, pq, null, true, false, true) == ct, "content ciphertext length differs");
            System.out.printf("run=%d rsaOnly=%d kemOnly=%d both=%d payloadCipher=%d singleKeyDecrypt=4/4%n",
                i, oldOnly.length, newOnly.length, dual.length, ct);
        }
        var control = kem.generateKeyPair();
        byte[] defaultDer = make(control, null, false);
        read(defaultDer, control, null, true, false, false);
        System.out.println("defaultKdf=1.3.133.16.840.9.44.1.2 der=" + defaultDer.length + " decrypt=pass");
    }
}
