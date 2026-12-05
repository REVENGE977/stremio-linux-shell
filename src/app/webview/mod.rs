mod ext;
mod imp;

use std::rc::Rc;

use adw::subclass::prelude::ObjectSubclassIsExt;
use gtk::{
    gio::Cancellable,
    glib::{self, clone, object::Cast},
};
use tracing::error;
use webkit::{
    NavigationPolicyDecision, PolicyDecisionType, UserContentInjectedFrames, UserScript,
    UserScriptInjectionTime, UserStyleLevel, UserStyleSheet, prelude::WebViewExt,
};

glib::wrapper! {
    pub struct WebView(ObjectSubclass<imp::WebView>)
        @extends gtk::Box, gtk::Widget,
        @implements gtk::Accessible, gtk::Buildable, gtk::ConstraintTarget;
}

impl Default for WebView {
    fn default() -> Self {
        glib::Object::builder()
            .property("hexpand", true)
            .property("vexpand", true)
            .build()
    }
}

impl WebView {
    pub fn set_interface_scale(&self, scale: u16) {
        self.imp().webview.set_zoom_level(f64::from(scale) / 100.0);
    }

    pub fn load_uri(&self, uri: &str) {
        let widget = self.imp();

        widget.webview.load_uri(uri);
    }

    /// Keeps the WebView transparent (matching upstream) to avoid Wayland fullscreen
    /// direct-scanout DMA-BUF artifacting on menu routes.
    pub fn set_transparent(&self, _transparent: bool) {
        let widget = self.imp();
        if !widget.transparent.get() {
            widget.transparent.set(true);
            webkit::prelude::WebViewExt::set_background_color(
                &widget.webview,
                &gtk::gdk::RGBA::new(0.0, 0.0, 0.0, 0.0),
            );
        }
    }

    pub fn inject_script(&self, script: &str) {
        let widget = self.imp();

        let user_script = UserScript::new(
            script,
            UserContentInjectedFrames::TopFrame,
            UserScriptInjectionTime::Start,
            &[],
            &[],
        );

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            user_content_manager.add_script(&user_script);
        }
    }

    /// Inject a dynamically-loaded plugin script (owned String) into the webview.
    pub fn inject_plugin_script(&self, script: &str) {
        let widget = self.imp();

        let user_script = UserScript::new(
            script,
            UserContentInjectedFrames::TopFrame,
            UserScriptInjectionTime::End,
            &[],
            &[],
        );

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            user_content_manager.add_script(&user_script);
        }
    }

    /// Inject a dynamically-loaded theme stylesheet (owned String) into the webview.
    pub fn inject_theme_css(&self, css: &str) {
        self.set_theme_css(Some(css));
    }

    /// Set or clear the active theme stylesheet dynamically without removing
    /// the shell's built-in performance stylesheet.
    pub fn set_theme_css(&self, css: Option<&str>) {
        let widget = self.imp();

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            if let Some(prev) = widget.theme_stylesheet.borrow_mut().take() {
                user_content_manager.remove_style_sheet(&prev);
            }

            if let Some(css) = css {
                let stylesheet = UserStyleSheet::new(
                    css,
                    UserContentInjectedFrames::TopFrame,
                    UserStyleLevel::Author,
                    &[],
                    &[],
                );
                user_content_manager.add_style_sheet(&stylesheet);
                *widget.theme_stylesheet.borrow_mut() = Some(stylesheet);
            }
        }
    }

    /// Set or replace the initial Enhanced data script injected at document start.
    pub fn set_initial_data_script(&self, script: &str) {
        let widget = self.imp();

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            if let Some(prev) = widget.initial_data_script.borrow_mut().take() {
                user_content_manager.remove_script(&prev);
            }

            let user_script = UserScript::new(
                script,
                UserContentInjectedFrames::TopFrame,
                UserScriptInjectionTime::Start,
                &[],
                &[],
            );
            user_content_manager.add_script(&user_script);
            *widget.initial_data_script.borrow_mut() = Some(user_script);
        }
    }

    pub fn reload(&self, bypass_cache: bool) {
        let widget = self.imp();
        if bypass_cache {
            widget.webview.reload_bypass_cache();
        } else {
            widget.webview.reload();
        }
    }

    fn ensure_inspector_wired(&self, inspector: &webkit::WebInspector) {
        let widget = self.imp();
        if widget.inspector_wired.replace(true) {
            return;
        }
        inspector.connect_closed(clone!(
            #[weak(rename_to = webview)]
            self,
            move |_| {
                webview.imp().inspector_open.set(false);
            }
        ));
    }

    pub fn dev_mode(&self, state: bool) {
        let widget = self.imp();

        if let Some(settings) = widget.webview.settings() {
            settings.set_enable_developer_extras(state);
        }

        if let Some(inspector) = widget.webview.inspector() {
            self.ensure_inspector_wired(&inspector);
            widget.inspector_open.set(state);
            if state {
                inspector.show();
            } else {
                inspector.close();
            }
        }
    }

    pub fn toggle_devtools(&self) {
        let widget = self.imp();

        if let Some(settings) = widget.webview.settings() {
            settings.set_enable_developer_extras(true);
        }

        if let Some(inspector) = widget.webview.inspector() {
            self.ensure_inspector_wired(&inspector);
            if widget.inspector_open.get() {
                widget.inspector_open.set(false);
                inspector.close();
            } else {
                widget.inspector_open.set(true);
                inspector.show();
            }
        }
    }

    pub fn send(&self, message: &str) {
        let widget = self.imp();

        let serialized_message =
            serde_json::to_string(&message).expect("Failed to serialize as JSON string");
        let script = format!("__postMessage({serialized_message})");

        widget
            .webview
            .evaluate_javascript(&script, None, None, Cancellable::NONE, |result| {
                if let Err(e) = result {
                    error!("Failed to send message: {e}");
                }
            });
    }

    pub fn evaluate_javascript(&self, script: &str) {
        let widget = self.imp();

        widget
            .webview
            .evaluate_javascript(script, None, None, Cancellable::NONE, |result| {
                if let Err(e) = result {
                    error!("Failed to evaluate javascript: {e}");
                }
            });
    }

    pub fn connect_ipc<T: Fn(WebView, &str) + 'static>(&self, callback: T) {
        let widget = self.imp();
        let webview = self;

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            user_content_manager.register_script_message_handler("ipc", None);
            user_content_manager.connect_script_message_received(
                Some("ipc"),
                clone!(
                    #[weak]
                    webview,
                    move |_, value| {
                        let message = value.to_string();
                        callback(webview, &message);
                    }
                ),
            );
        }
    }

    pub fn connect_enhanced_ipc<T: Fn(WebView, &str) + 'static>(&self, callback: T) {
        let widget = self.imp();
        let webview = self;

        if let Some(user_content_manager) = widget.webview.user_content_manager() {
            let cb = std::rc::Rc::new(callback);

            user_content_manager.register_script_message_handler("enhanced", None);
            let cb_clone = cb.clone();
            user_content_manager.connect_script_message_received(
                Some("enhanced"),
                clone!(
                    #[weak]
                    webview,
                    move |_, value| {
                        let message = value.to_string();
                        cb_clone(webview, &message);
                    }
                ),
            );

            user_content_manager.register_script_message_handler("enhancedIpc", None);
            let cb_clone2 = cb.clone();
            user_content_manager.connect_script_message_received(
                Some("enhancedIpc"),
                clone!(
                    #[weak]
                    webview,
                    move |_, value| {
                        let message = value.to_string();
                        cb_clone2(webview, &message);
                    }
                ),
            );
        }
    }

    pub fn connect_fullscreen<T: Fn(bool) + 'static>(&self, callback: T) {
        let widget = self.imp();

        let cb = Rc::new(callback);

        let callback = cb.clone();
        widget.webview.connect_enter_fullscreen(move |_| {
            callback(true);
            true
        });

        let callback = cb.clone();
        widget.webview.connect_leave_fullscreen(move |_| {
            callback(false);
            true
        });
    }

    pub fn connect_open_external<T: Fn(String) + 'static>(&self, callback: T) {
        let widget = self.imp();
        let cb = Rc::new(callback);

        let callback = cb.clone();
        widget
            .webview
            .connect_decide_policy(move |_, decision, decision_type| {
                if let Some(uri) = decision
                    .downcast_ref::<NavigationPolicyDecision>()
                    .and_then(|decision| decision.navigation_action())
                    .and_then(|action| action.request())
                    .and_then(|request| request.uri())
                {
                    match decision_type {
                        PolicyDecisionType::NavigationAction if uri.starts_with("data:") => {
                            callback(uri.replace("data:", ""));
                        }
                        PolicyDecisionType::NewWindowAction => {
                            callback(uri.to_string());
                        }
                        _ => {}
                    }
                }

                true
            });

        let callback = cb.clone();
        widget.webview.connect_create(move |_, navigation_action| {
            if let Some(uri) = navigation_action
                .request()
                .and_then(|request| request.uri())
            {
                callback(uri.to_string());
            }

            None
        });
    }
}
