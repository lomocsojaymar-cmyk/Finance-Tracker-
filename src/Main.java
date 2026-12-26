package ph.moneytrack.personal;
import android.app.*;
import android.content.*;
import android.database.sqlite.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import android.hardware.biometrics.BiometricPrompt;
import android.util.Base64;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public class Main extends Activity {
 WebView web;
 SharedPreferences prefs;
 volatile boolean locked;
 boolean stopped, picking;
 CancellationSignal signal;
 String pending; volatile String incoming;
 void js(String s){runOnUiThread(()->web.evaluateJavascript(s,null));}
 void message(String s){runOnUiThread(()->Toast.makeText(this,s,Toast.LENGTH_LONG).show());}
 protected void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  prefs=getSharedPreferences("security",0);
  locked=prefs.contains("pin");
  web=new WebView(this);
  android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
  frame.addView(web);setContentView(frame);
  if(Build.VERSION.SDK_INT>=35)frame.setOnApplyWindowInsetsListener((v,i)->{
   android.graphics.Insets a=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
   v.setPadding(a.left,a.top,a.right,a.bottom);return WindowInsets.CONSUMED;
  });
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
  web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  web.setWebChromeClient(new WebChromeClient());
  web.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    String url=r.getUrl().toString();
    for(String file:new String[]{"index.html","app.js","core.js","style.css","wallet.png"}){
     if(url.equals("https://moneytrack.invalid/"+file))try{
      String mime=file.endsWith("png")?"image/png":file.endsWith("js")?"application/javascript":file.endsWith("css")?"text/css":"text/html";
      return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));
     }catch(IOException ignored){}
    }
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
  });
  web.addJavascriptInterface(new Bridge(),"Phone");
  web.loadUrl("https://moneytrack.invalid/index.html");
  Reminder.schedule(this);
 }
 public void onConfigurationChanged(android.content.res.Configuration config){
  super.onConfigurationChanged(config);
  js("window.refresh&&refresh()");
 }
 protected void onStop(){
  stopped=true;
  if(prefs.contains("pin")){
   locked=true;web.setVisibility(View.INVISIBLE);
   if(signal!=null)signal.cancel();
  }
  super.onStop();
 }
 protected void onResume(){
  super.onResume();
  if(stopped){
   stopped=false;
   if(locked)web.reload();
   else js("window.refresh&&refresh()");
   if(!locked)web.setVisibility(View.VISIBLE);
  }
 }
 public void onBackPressed(){web.evaluateJavascript("window.back&&back()",v->{if(!"true".equals(v))moveTaskToBack(true);});}
 String hash(String p,String salt)throws Exception{
  return Base64.encodeToString(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(
   new PBEKeySpec(p.toCharArray(),Base64.decode(salt,0),150000,256)).getEncoded(),2);
 }
 public class Bridge {
  @JavascriptInterface public void lockReady(){
   runOnUiThread(()->{if(!stopped)web.setVisibility(View.VISIBLE);});
  }
  @JavascriptInterface public void requestAlerts(){
   if(Build.VERSION.SDK_INT>=33&&!prefs.getBoolean("asked",false)&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)notifications();
  }
  @JavascriptInterface public boolean nightMode(){
   return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
    ==android.content.res.Configuration.UI_MODE_NIGHT_YES;
  }
  @JavascriptInterface public boolean locked(){return locked;}
  @JavascriptInterface public boolean secured(){return prefs.contains("pin");}
  @JavascriptInterface public boolean bio(){return prefs.getBoolean("bio",false);}
  @JavascriptInterface public boolean check(String pin){
   if(System.currentTimeMillis()<prefs.getLong("until",0))return false;
   try{
    if(secured()&&hash(pin,prefs.getString("salt","")).equals(prefs.getString("pin",""))){
     prefs.edit().remove("fails").remove("until").commit();locked=false;return true;
    }
    int n=prefs.getInt("fails",0)+1;
    prefs.edit().putInt("fails",n).putLong("until",System.currentTimeMillis()+(n>=5?30000:0)).commit();
   }catch(Exception e){}
   return false;
  }
  @JavascriptInterface public boolean secure(String old,String pin,boolean biometric){
   if(locked||(secured()&&!check(old)))return false;
   try{
    if(pin.isEmpty())return prefs.edit().clear().commit();
    if(!pin.matches("[0-9]{6,12}"))return false;
    byte[] b=new byte[16];new SecureRandom().nextBytes(b);
    String salt=Base64.encodeToString(b,2);
    return prefs.edit().putString("pin",hash(pin,salt)).putString("salt",salt).putBoolean("bio",biometric).commit();
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public void authenticate(){
   if(!locked||!bio())return;
   runOnUiThread(()->{
    try{
     signal=new CancellationSignal();
     new BiometricPrompt.Builder(Main.this).setTitle("Unlock MoneyTrack")
      .setNegativeButton("Use PIN",getMainExecutor(),(d,w)->{}).build()
      .authenticate(signal,getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
       public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r){
        if(!stopped){locked=false;web.reload();}
       }
       public void onAuthenticationError(int e,CharSequence m){message(m.toString());}
      });
    }catch(Exception e){message("Biometrics unavailable. Use PIN.");}
   });
  }
  @JavascriptInterface public String load(){
   if(locked)return "";
   try{return Reminder.read(Main.this);}catch(Exception e){return "";}
  }
  @JavascriptInterface public boolean save(String data){
   if(locked||data.length()>12000000)return false;
   try(SQLiteDatabase d=Reminder.db(Main.this)){
    d.execSQL("INSERT OR REPLACE INTO ledger VALUES(1,?)",new Object[]{data});return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public void notifyBudget(String msg){
   if(!locked)try{Reminder.alert(Main.this,msg,1);}catch(Exception ignored){}
  }
  @JavascriptInterface public void notifications(){
   runOnUiThread(()->{
    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0&&!prefs.getBoolean("asked",false)){
     prefs.edit().putBoolean("asked",true).apply();requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
    }else startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE",getPackageName()));
   });
  }
  @JavascriptInterface public String restored(){if(locked)return "";String v=incoming;incoming=null;return v==null?"":v;}
  @JavascriptInterface public String encrypt(String data,String pass){
   if(!locked)try{return Backup.encrypt(data,pass);}catch(Exception ignored){}
   return "";
  }
  @JavascriptInterface public String decrypt(String data,String pass){
   if(!locked)try{return Backup.decrypt(data,pass);}catch(Exception ignored){}
   return "";
  }
  @JavascriptInterface public void document(String type,String content){
   if(locked)return;
   runOnUiThread(()->{
    if(picking)return;
    try{
     boolean read=type.equals("open");
     Intent i=new Intent(read?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
     i.setType(read?"*/*":type.equals("csv")?"text/csv":type.equals("mtbackup")?"application/octet-stream":"application/"+type);
     if(!read)i.putExtra(Intent.EXTRA_TITLE,"MoneyTrack-"+java.time.LocalDate.now()+"."+type);
     pending=content;picking=true;startActivityForResult(i,read?4:type.equals("pdf")?3:2);
    }catch(Exception e){picking=false;message("No document picker available");}
   });
  }
 }
 protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);picking=false;
  if(result!=RESULT_OK||data==null){pending=null;return;}
  try{
   if(code==4){
    try(InputStream in=getContentResolver().openInputStream(data.getData())){
     ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
     while((n=in.read(b))!=-1){bytes.write(b,0,n);if(bytes.size()>49000000)throw new IOException();}
     incoming=bytes.toString("UTF-8").trim();if(incoming.isEmpty())throw new IOException();
     if(!locked)js("window.refresh&&refresh()");
    }
   }else{
    if(pending==null)throw new IOException();
    try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
     if(code==3)pdf(out,pending);else out.write(pending.getBytes(StandardCharsets.UTF_8));
    }
    message("File saved");
   }
  }catch(Exception e){message("File operation failed. Check the file and storage.");}
  pending=null;
 }
 void pdf(OutputStream out,String content)throws Exception{
  android.graphics.pdf.PdfDocument doc=new android.graphics.pdf.PdfDocument();
  android.graphics.Paint p=new android.graphics.Paint(1);
  JSONArray lines=new JSONArray(content);
  int i=0,page=0;
  while(i<lines.length()){
   android.graphics.pdf.PdfDocument.Page sheet=doc.startPage(new android.graphics.pdf.PdfDocument.PageInfo.Builder(595,842,++page).create());
   android.graphics.Canvas c=sheet.getCanvas();p.setTextScaleX(1);p.setColor(0xff114c40);p.setTextSize(18);
   c.drawText("MoneyTrack    /    "+page,30,45,p);p.setTextSize(10);
   for(int y=78;y<815&&i<lines.length();y+=16){
    String line=lines.getString(i++);p.setTextScaleX(1);
    if(p.measureText(line)>532)p.setTextScaleX(532/p.measureText(line));
    c.drawText(line,30,y,p);
   }
   doc.finishPage(sheet);
  }
  doc.writeTo(out);doc.close();
 }
}
