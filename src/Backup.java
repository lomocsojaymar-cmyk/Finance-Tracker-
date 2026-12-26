package ph.moneytrack.personal;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

final class Backup {
 static final String HEADER = "MoneyTrack-1.";
 private static final SecureRandom random = new SecureRandom();

 private static Cipher cipher(int mode, String password, byte[] salt, byte[] nonce) throws Exception {
  PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 600000, 256);
  byte[] key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
  spec.clearPassword();
  Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
  cipher.init(mode, new SecretKeySpec(key,"AES"), new GCMParameterSpec(128,nonce));
  Arrays.fill(key,(byte)0);
  cipher.updateAAD(HEADER.getBytes(StandardCharsets.US_ASCII));
  return cipher;
 }
 static String encrypt(String data,String password) throws Exception {
  if(password.length()<10)throw new IllegalArgumentException();
  byte[] salt=new byte[16],nonce=new byte[12];
  random.nextBytes(salt);random.nextBytes(nonce);
  byte[] encrypted=cipher(Cipher.ENCRYPT_MODE,password,salt,nonce).doFinal(data.getBytes(StandardCharsets.UTF_8));
  Base64.Encoder encoder=Base64.getEncoder();
  return HEADER+encoder.encodeToString(salt)+"."+encoder.encodeToString(nonce)+"."+encoder.encodeToString(encrypted);
 }
 static String decrypt(String data,String password) throws Exception {
  if(!data.startsWith(HEADER))throw new IllegalArgumentException();
  String[] parts=data.substring(HEADER.length()).split("[.]",3);
  Base64.Decoder decoder=Base64.getDecoder();
  byte[] salt=decoder.decode(parts[0]),nonce=decoder.decode(parts[1]);
  if(salt.length!=16||nonce.length!=12)throw new IllegalArgumentException();
  return new String(cipher(Cipher.DECRYPT_MODE,password,salt,nonce).doFinal(decoder.decode(parts[2])),StandardCharsets.UTF_8);
 }
}
