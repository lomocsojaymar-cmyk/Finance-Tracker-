package ph.moneytrack.personal;
public class BackupTest {
 public static void main(String[] args)throws Exception {
  String data="{\"note\":\"₱ café 旅行\"}",pass="test only 1234";
  String file=Backup.encrypt(data,pass);
  if(!Backup.decrypt(file,pass).equals(data)||file.equals(Backup.encrypt(data,pass)))throw new AssertionError();
  try{Backup.decrypt(file,"incorrect password");throw new AssertionError();}catch(javax.crypto.AEADBadTagException expected){}
  String damaged=file.substring(0,60)+(file.charAt(60)=='a'?'b':'a')+file.substring(61);
  try{Backup.decrypt(damaged,pass);throw new AssertionError();}catch(javax.crypto.AEADBadTagException expected){}
  System.out.println("Backup round trip, wrong password and file damage tests passed");
 }
}
