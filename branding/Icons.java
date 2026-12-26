import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

// Export Android and WebView icon sizes from the same square source artboard.
class Icons {
 public static void main(String[] args) throws Exception {
  BufferedImage art=ImageIO.read(new File("branding/original.jpg"));
  icon(art,1610,432,"res/drawable-nodpi/wallet.png");
  icon(art,960,168,"assets/wallet.png");
 }
 static void icon(BufferedImage art,int viewport,int pixels,String path) throws Exception {
  BufferedImage bitmap=new BufferedImage(pixels,pixels,BufferedImage.TYPE_INT_RGB);
  Graphics2D g=bitmap.createGraphics();
  g.setColor(Color.WHITE);
  g.fillRect(0,0,pixels,pixels);
  int margin=(viewport-800)/2;
  Image scaled=art.getSubimage(624,466,800,800).getScaledInstance(Math.round(800f*pixels/viewport),-1,Image.SCALE_AREA_AVERAGING);
  int offset=Math.round((float)margin*pixels/viewport);
  g.drawImage(scaled,offset,offset,null);
  g.dispose();
  ImageIO.write(bitmap,"png",new File(path));
 }
}
