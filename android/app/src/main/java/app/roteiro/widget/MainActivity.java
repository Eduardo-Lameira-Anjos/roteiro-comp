package app.roteiro.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.os.Bundle;
import android.widget.*;

public class MainActivity extends Activity {
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(48, 120, 48, 48);
    EditText input = new EditText(this);
    input.setHint("Cole o link do roteiro");
    input.setText(getSharedPreferences("w", 0).getString("link", ""));
    Button save = new Button(this);
    save.setText("Salvar e atualizar widget");
    save.setOnClickListener(x -> {
      String link = input.getText().toString().trim();
      if (!link.matches("https://[^#\\s]+#v=[a-f0-9]{32}")) { input.setError("Link inválido"); return; }
      getSharedPreferences("w", 0).edit().putString("link", link).apply();
      for (Class<?> k : new Class<?>[] {Widget4x2.class, Widget5x2.class}) {
        int[] ids = AppWidgetManager.getInstance(this).getAppWidgetIds(new ComponentName(this, k));
        sendBroadcast(new Intent(this, k).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids));
      }
      Toast.makeText(this, "Salvo. Agora adicione o widget na tela inicial.", Toast.LENGTH_LONG).show();
    });
    box.addView(input);
    box.addView(save);
    setContentView(box);
  }
}
