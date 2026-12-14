#include <pebble.h>

static Window *window;
static TextLayer *status;
static AppTimer *timeout;
static int direction;
static bool ready, picking, has_entry;
static uint32_t key;
static char message[200];

static void finish(const char *text) {
  if (timeout) app_timer_cancel(timeout);
  timeout = NULL;
  direction = 0;
  snprintf(message, sizeof(message), "%s", text);
  text_layer_set_text(status, message);
}

static void expired(void *data) {
  timeout = NULL;
  has_entry = false;
  finish("Check phone and permissions.\nUp or Down to retry");
}

static void send_direction(void) {
  DictionaryIterator *out;
  if (app_message_outbox_begin(&out) != APP_MSG_OK) {
    finish("Phone busy. Try again.");
    return;
  }
  dict_write_int32(out, key, direction);
  if (app_message_outbox_send() != APP_MSG_OK) finish("Check phone connection");
}

static void start(uint32_t action, int step) {
  if (timeout) return;
  key = action;
  direction = step;
  text_layer_set_text(status, picking ? "Loading..." : step > 0 ? "Next face..." : "Previous face...");
  timeout = app_timer_register(12000, expired, NULL);
  if (ready) send_direction();
}

static void inbox(DictionaryIterator *in, void *context) {
  Tuple *error = dict_find(in, MESSAGE_KEY_Status);
  if (error) {
    has_entry = false;
    finish(error->value->cstring);
  }
  Tuple *entry = dict_find(in, MESSAGE_KEY_Entry);
  Tuple *included = dict_find(in, MESSAGE_KEY_Included);
  if (entry && included) {
    char text[200];
    snprintf(text, sizeof(text), "%s\n%s", entry->value->cstring,
      included->value->uint8 ? "Select to remove" : "Select to add");
    has_entry = true;
    finish(text);
  }
  if (dict_find(in, MESSAGE_KEY_Ready)) {
    ready = true;
    if (timeout) send_direction();
  }
}

static void click(ClickRecognizerRef ref, void *context) {
  if (timeout) return;
  ButtonId button = click_recognizer_get_button_id(ref);
  if (button == BUTTON_ID_SELECT) {
    picking = true;
    start(has_entry ? MESSAGE_KEY_Toggle : MESSAGE_KEY_Browse, has_entry ? 1 : 0);
  } else {
    start(picking ? MESSAGE_KEY_Browse : MESSAGE_KEY_Direction, button == BUTTON_ID_UP ? -1 : 1);
  }
}

static void configure(void *context) {
  window_single_click_subscribe(BUTTON_ID_SELECT, click);
  window_single_click_subscribe(BUTTON_ID_UP, click);
  window_single_click_subscribe(BUTTON_ID_DOWN, click);
}

int main(void) {
  window = window_create();
  window_set_background_color(window, GColorBlack);
  window_set_click_config_provider(window, configure);
  status = text_layer_create(GRect(24, 60, 212, 154));
  text_layer_set_background_color(status, GColorBlack);
  text_layer_set_text_color(status, GColorWhite);
  text_layer_set_font(status, fonts_get_system_font(FONT_KEY_GOTHIC_24_BOLD));
  text_layer_set_text_alignment(status, GTextAlignmentCenter);
  text_layer_set_text(status, "Face Flip\nSelect to pick faces\nUp / Down to flip");
  layer_add_child(window_get_root_layer(window), text_layer_get_layer(status));
  app_message_register_inbox_received(inbox);
  app_message_open(256, 64);
  window_stack_push(window, false);
  if (launch_reason() == APP_LAUNCH_QUICK_LAUNCH) {
    ButtonId button = launch_button();
    if (button == BUTTON_ID_UP || button == BUTTON_ID_DOWN)
      start(MESSAGE_KEY_Direction, button == BUTTON_ID_UP ? -1 : 1);
  }
  app_event_loop();
  if (timeout) app_timer_cancel(timeout);
  app_message_deregister_callbacks();
  text_layer_destroy(status);
  window_destroy(window);
}
