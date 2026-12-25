package app.roteiro.widget;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.widget.RemoteViews;
import java.io.*;
import java.net.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

public class Widget4x2 extends AppWidgetProvider {
  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    PendingResult done = goAsync();
    new Thread(() -> {
      try { draw(c, m, ids); } catch (Exception e) { /* sem rede: mantém o último conteúdo */ }
      finally { done.finish(); }
    }).start();
  }

  private static byte[] get(String url) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
    h.setConnectTimeout(4000);
    h.setReadTimeout(4000);
    try (InputStream in = h.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      byte[] b = new byte[8192];
      for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
      return out.toByteArray();
    } finally { h.disconnect(); }
  }

  private static void draw(Context c, AppWidgetManager m, int[] ids) throws Exception {
    String link = c.getSharedPreferences("w", 0).getString("link", null);
    if (link == null) return;
    Uri u = Uri.parse(link);
    String api = "https://" + u.getAuthority() + "/api/trip?t=" + u.getFragment().substring(2);
    JSONObject items = new JSONObject(new String(get(api), "UTF-8"));
    String now = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).format(new Date());
    JSONObject next = null;
    String best = null;
    for (Iterator<String> it = items.keys(); it.hasNext(); ) {
      String id = it.next();
      JSONObject s = items.optJSONObject(id);
      if (id.equals("_config") || s == null || s.optBoolean("done")) continue;
      String time = s.optString("time");
      String at = s.optString("date") + "T" + (time.isEmpty() ? "23:59" : time);
      if (at.compareTo(now) >= 0 && (best == null || at.compareTo(best) < 0)) { best = at; next = s; }
    }
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
    Bitmap photo = null;
    if (next == null) {
      v.setTextViewText(R.id.name, "Nenhuma próxima atração");
      v.setTextViewText(R.id.when, "");
    } else {
      Date d = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(next.getString("date"));
      String time = next.optString("time");
      v.setTextViewText(R.id.name, next.optString("name"));
      v.setTextViewText(R.id.when, new SimpleDateFormat("EEE, dd/MM", new Locale("pt", "BR")).format(d)
          + " · " + (time.isEmpty() ? "sem horário" : time));
      JSONArray imgs = next.optJSONArray("imgs");
      if (imgs != null && imgs.length() > 0) try {
        byte[] b = get(api + "&f=" + imgs.getString(0));
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(b, 0, b.length, o);
        o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 600) o.inSampleSize *= 2;
        o.inJustDecodeBounds = false;
        photo = BitmapFactory.decodeByteArray(b, 0, b.length, o);
      } catch (IOException e) { /* mostra sem foto */ }
    }
    v.setImageViewBitmap(R.id.img, photo);
    v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 0,
        new Intent(Intent.ACTION_VIEW, u), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    m.updateAppWidget(ids, v);
  }
}
