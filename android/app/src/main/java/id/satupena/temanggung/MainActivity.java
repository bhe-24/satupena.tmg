package id.satupena.temanggung;

import android.os.Bundle;
import android.view.Window;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            int primaryColor = ContextCompat.getColor(this, R.color.colorPrimary);
            int darkColor = ContextCompat.getColor(this, R.color.colorPrimaryDark);
            window.getDecorView().setBackgroundColor(primaryColor);
            window.setStatusBarColor(primaryColor);
            window.setNavigationBarColor(darkColor);
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(window, window.getDecorView());
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }
    }
}
