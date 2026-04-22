// Media viewer
class OpdExtMediaViewer {
    constructor() {
        this.Preview = (media_info, pre_index, screen_name, tweet_id) => {
            const media_viewer_div = document.createElement("div");
            const media_viewer_dialog = document.createElement("dialog");
            const mediaHTMLAt = (idx) => {
                const info = media_info[idx];
                if (!info) return "";

                if (["animated_gif","video"].includes(info.type)) {
                    return `
                    <div data-media-card
                        style="position:relative;width:fit-content;max-width:100%;margin:0 auto;"
                    >
                        <button type="button" data-media-download="${idx}"
                            style="position:absolute;top:10px;right:10px;z-index:1;border:0;background:#2f2f2fa3;cursor:pointer;outline:none;border-radius:10px;"
                        ><span class="media_viewer_icon_download opd_media_viewer_func_btn_icon_color"></span></button>
                        <video data-media
                            style="display:block;width:auto;height:auto;max-width:100%;max-height:80vh;object-fit:contain;"
                            src="${info.video_info.variants.at(-1).url}"
                            controls
                            autoplay
                            playsinline
                        ></video>
                    </div>`;
                }

                if (info.type === "photo") {
                    return `
                    <div data-media-card
                        style="position:relative;width:fit-content;max-width:100%;margin:0 auto;"
                    >
                        <button type="button" data-media-download="${idx}"
                            style="position:absolute;top:10px;right:10px;z-index:1;border:0;background:#2f2f2fa3;cursor:pointer;outline:none;border-radius:10px;"
                        ><span class="media_viewer_icon_download opd_media_viewer_func_btn_icon_color"></span></button>
                        <img data-media
                            style="display:block;width:auto;height:auto;max-width:100%;max-height:80vh;object-fit:contain;"
                            src="${info.media_url_https + "?name=orig"}"
                        />
                    </div>`;
                }

                return "";
            };

            Object.assign(media_viewer_dialog, {
                id: "opd_media_viewer",
                style: "z-index:999999;border:none;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:12px;width:85vw;height:85vh;overflow:hidden;"
            });
            media_viewer_dialog.closedBy = "any";
            media_viewer_dialog.innerHTML = `
            <div style="width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;align-items:center;">
                <div class="opd_media_viewer_func_btn_circle" style="display:flex;width:100%;justify-content:flex-end;">
                    <button type="button" data-close><span class="media_viewer_icon_close opd_media_viewer_func_btn_icon_color"></span></button>
                </div>

                <div data-media-list style="display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;align-items:center;gap:16px;width:100%;padding:0 80px 16px;box-sizing:border-box;">
                    ${media_info.map((_, idx) => mediaHTMLAt(idx)).join("")}
                </div>
            </div>
            `;
            media_viewer_div.appendChild(media_viewer_dialog);
            const append_viewer_element = document.body.appendChild(media_viewer_div);

            for (const video_element of append_viewer_element.getElementsByTagName("video")) {
                video_element.volume = 0.2;
            }

            function media_viewer_close(){
                for (const video_element of append_viewer_element.getElementsByTagName("video")) {
                    video_element.pause();
                    video_element.remove();
                }
                media_viewer_div.remove();
            }

            media_viewer_dialog.addEventListener("close", () => media_viewer_close());
            media_viewer_dialog.querySelector("[data-close]")?.addEventListener("click", () => media_viewer_close());

            media_viewer_dialog.addEventListener("click", (event)=>{
                if(!event.target.closest("[data-media-card], button")){
                    media_viewer_close();
                }
            })

            media_viewer_dialog.querySelectorAll("[data-media-download]").forEach((button) => {
                button.addEventListener("click", () => {
                    const media_index = Number(button.dataset.mediaDownload);
                    this.DownloadMedia(media_info[media_index], screen_name, tweet_id, media_index);
                });
            });

            media_viewer_dialog.showModal();
            media_viewer_dialog.querySelectorAll("[data-media-card]")[pre_index]?.scrollIntoView({block: "center"});
        }

        this.DownloadMedia = async (media, screen_name, tweet_id, media_index) => {
            let media_src = null;
            if (["animated_gif","video"].includes(media?.type)) {
                media_src = media.video_info.variants.at(-1).url;
            }
            if (media?.type === "photo") {
                media_src = media.media_url_https + '?name=orig';
            }
            const res = await fetch(media_src);
            const blob = await res.blob();

            const a = document.createElement("a");
            const objectUrl = URL.createObjectURL(blob);

            a.href = objectUrl;
            a.download = this.GetDownloadFileName(media, media_src, screen_name, tweet_id, media_index);
            document.body.appendChild(a);
            a.click();

            URL.revokeObjectURL(objectUrl);
            document.body.removeChild(a);
        }

        this.GetDownloadFileName = (media, media_src, screen_name, tweet_id, media_index) => {
            const name = this.SanitizeFileName(screen_name);
            const id = this.SanitizeFileName(tweet_id);
            const media_type = ["animated_gif","video"].includes(media?.type) ? "mov" : "img";
            const image_num = media_type === "img" && Number.isInteger(media_index) ? media_index + 1 : "";
            const ext = this.GetMediaExtension(media, media_src);

            if (name && id && ext) return `${name}-${id}-${media_type}${image_num}.${ext}`;
            if (id && ext) return `${id}.${ext}`;
            return id ?? "";
        }

        this.GetMediaExtension = (media, media_src) => {
            if (media?.type === "photo") {
                const match = media.media_url_https?.match(/\.([a-z0-9]+)$/i);
                return match?.[1]?.toLowerCase() ?? "jpg";
            }

            const path = new URL(media_src).pathname;
            const match = path.match(/\.([a-z0-9]+)$/i);
            return match?.[1]?.toLowerCase() ?? "mp4";
        }

        this.SanitizeFileName = (value) => {
            if (typeof value !== "string") return "";
            return value.replace(/[\\/:*?"<>|]/g, "_").trim();
        }
    }
}
