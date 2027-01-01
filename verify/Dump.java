import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.view.accessibility.AccessibilityNodeInfo;
import java.io.PrintStream;

/**
 * Prints the views on screen like `uiautomator dump`, but does not wait for a second without any
 * change. A running clock changes every second, so the normal command can fail on such a screen.
 * Built and started on the emulator by workout.mjs. It is not part of the app.
 */
public final class Dump {
  public static void main(String[] args) throws Exception {
    Class<?> type = Class.forName("com.android.uiautomator.core.UiAutomationShellWrapper");
    Object shell = type.getConstructor().newInstance();
    type.getMethod("connect").invoke(shell);
    int code = 1;
    try {
      UiAutomation ui = (UiAutomation) type.getMethod("getUiAutomation").invoke(shell);
      AccessibilityServiceInfo info = ui.getServiceInfo();
      info.flags |= AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS | AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
      ui.setServiceInfo(info);
      // Until nothing moves any more. Texts may change, and after 2 seconds it is taken as it is.
      String places = null;
      StringBuilder xml = new StringBuilder();
      for (long end = System.currentTimeMillis() + 2000; System.currentTimeMillis() < end; Thread.sleep(150)) {
        AccessibilityNodeInfo root = ui.getRootInActiveWindow();
        if (root == null) continue;
        StringBuilder now = new StringBuilder();
        xml.setLength(0);
        add(root, xml, now);
        if (now.toString().equals(places)) break;
        places = now.toString();
      }
      PrintStream out = new PrintStream(System.out, true, "UTF-8");
      out.print(xml);
      out.flush();
      code = xml.length() > 0 ? 0 : 1;
    } finally {
      type.getMethod("disconnect").invoke(shell);
    }
    System.exit(code);
  }

  private static void add(AccessibilityNodeInfo n, StringBuilder xml, StringBuilder places) {
    if (!n.isVisibleToUser()) return;
    Rect r = new Rect();
    n.getBoundsInScreen(r);
    places.append(n.getClassName()).append(r.toShortString());
    xml.append("<node");
    attribute(xml, "text", n.getText());
    attribute(xml, "resource-id", n.getViewIdResourceName());
    attribute(xml, "class", n.getClassName());
    attribute(xml, "content-desc", n.getContentDescription());
    attribute(xml, "clickable", String.valueOf(n.isClickable()));
    attribute(xml, "checked", String.valueOf(n.isChecked()));
    attribute(xml, "selected", String.valueOf(n.isSelected()));
    attribute(xml, "bounds", "[" + r.left + "," + r.top + "][" + r.right + "," + r.bottom + "]");
    xml.append(">\n");
    for (int i = 0; i < n.getChildCount(); i++) {
      AccessibilityNodeInfo child = n.getChild(i);
      if (child != null) add(child, xml, places);
    }
  }

  private static void attribute(StringBuilder xml, String name, CharSequence value) {
    String text = value == null ? "" : value.toString();
    xml.append(' ').append(name).append("=\"").append(text.replace("&", "&amp;").replace("<", "&lt;")
        .replace(">", "&gt;").replace("\"", "&quot;").replace("\n", "&#10;")).append('"');
  }
}
