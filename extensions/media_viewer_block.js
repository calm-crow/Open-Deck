// Media viewer blocker
class OpdMediaViewerBlocker {
    constructor() {
        this.opd_send_media_info_token = null;
        this.Init = (column_window) => {
            const target_document = column_window.document;
            const root = target_document.documentElement;

            if (root.hasAttribute("opd_media_viewer_blocker_initialized")) {
                this.opd_send_media_info_token = root.getAttribute("opd_media_viewer_blocker_token");
                return;
            }

            const helper_script = target_document.createElement("script");
            helper_script.src = chrome.runtime.getURL("extensions/media_viewer_block_helper.js");

            this.opd_send_media_info_token = crypto.randomUUID();
            root.setAttribute("opd_media_viewer_blocker_initialized", "true");
            root.setAttribute("opd_media_viewer_blocker_token", this.opd_send_media_info_token);

            helper_script.addEventListener("load", () => {
                target_document.dispatchEvent(new CustomEvent("opd_send_media_info_init", {
                    bubbles: true,
                    composed: true,
                    detail: JSON.stringify({token: this.opd_send_media_info_token})
                }));

                document.addEventListener("keydown", (event) => {
                    if (event.key === "Alt") {
                        target_document.dispatchEvent(new CustomEvent("opd_media_viewer_shotcut", {
                            bubbles: true,
                            composed: true,
                            detail: JSON.stringify({token: this.opd_send_media_info_token, keys: {alt: true}})
                        }));
                    }
                });
                document.addEventListener("keyup", (event) => {
                    if (event.key === "Alt") {
                        target_document.dispatchEvent(new CustomEvent("opd_media_viewer_shotcut", {
                            bubbles: true,
                            composed: true,
                            detail: JSON.stringify({token: this.opd_send_media_info_token, keys: {alt: false}})
                        }));
                    }
                });
            }, {once: true});

            target_document.head.appendChild(helper_script);
        }
    }
}
