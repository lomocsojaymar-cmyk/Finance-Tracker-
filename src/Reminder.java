package ph.moneytrack.personal;
import android.app.*;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import java.time.*;
import org.json.*;

public class Reminder extends BroadcastReceiver {
 static SQLiteDatabase db(Context c){
  SQLiteDatabase d=c.openOrCreateDatabase("money.db",0,null);
  d.execSQL("CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,data TEXT NOT NULL)");
  return d;
 }
 static String read(Context c){
  try(SQLiteDatabase d=db(c);Cursor r=d.rawQuery("WITH RECURSIVE parts(pos) AS (VALUES(1) UNION ALL SELECT pos+200000 FROM parts WHERE pos+200000<=(SELECT length(data) FROM ledger WHERE id=1)) SELECT substr(data,pos,200000) FROM ledger,parts WHERE id=1 ORDER BY pos",null)){
   StringBuilder value=new StringBuilder(); while(r.moveToNext())value.append(r.getString(0)); return value.length()==0?"null":value.toString();
  }
 }
 static void alert(Context c,String msg,int id){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  n.createNotificationChannel(new NotificationChannel("finance","Bills and budgets",3));
  PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
  n.notify(id,new Notification.Builder(c,"finance").setSmallIcon(android.R.drawable.ic_dialog_info)
    .setContentTitle("MoneyTrack").setContentText(msg).setContentIntent(open).setAutoCancel(true)
    .setVisibility(Notification.VISIBILITY_PRIVATE).build());
 }
 static void schedule(Context c){
  ZonedDateTime now=ZonedDateTime.now(),next=now.withHour(9).withMinute(0).withSecond(0);
  if(!next.isAfter(now))next=next.plusDays(1);
  c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.toInstant().toEpochMilli(),
   PendingIntent.getBroadcast(c,0,new Intent(c,Reminder.class),PendingIntent.FLAG_IMMUTABLE));
 }
 public void onReceive(Context c,Intent i){
  schedule(c);
  try{
   JSONArray a=new JSONObject(read(c)).getJSONArray("bills");
   for(int k=0;k<a.length();k++){
    if(!LocalDate.parse(a.getJSONObject(k).getString("date")).isAfter(LocalDate.now().plusDays(3))){
     alert(c,"A bill is overdue or due within three days.",2);break;
    }
   }
  }catch(Exception ignored){}
 }
}
