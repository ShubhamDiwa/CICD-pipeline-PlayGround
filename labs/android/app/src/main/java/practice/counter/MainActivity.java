package practice.counter;

import android.app.Activity;
import android.os.Bundle;
import android.widget.Button;

public class MainActivity extends Activity {
    private int count;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        count = state == null ? 0 : state.getInt("count");
        Button button = new Button(this);
        button.setTextSize(32);
        button.setBackgroundColor(0xff103b43);
        button.setTextColor(0xff90ffe2);
        button.setText(getString(R.string.count, count));
        button.setOnClickListener(v -> {
            count = Counter.next(count);
            button.setText(getString(R.string.count, count));
        });
        setContentView(button);
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putInt("count", count);
    }
}
