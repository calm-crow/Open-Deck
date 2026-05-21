// Media viewer helper
(() => {
    let opd_send_media_info_token = null;
    let is_alt_pressed = false;
    let opd_status_url_fallback = null;

    document.addEventListener("click", (e) => {
        if (is_alt_pressed) return;

        const quoted = e.target.closest('div[tabindex="0"][role="link"]');
        const img = e.target.closest('img, div[data-testid="videoComponent"]');
        if (!img) return;

        let video_wrapper_props = null;
        if (img.getAttribute("data-testid") === "videoComponent") {
            video_wrapper_props = get_props(img.querySelector('div[tabindex="0"]'), "Props");
        }

        let root_props = get_props(img.closest('div[aria-labelledby][id]'), "Props");
        if (quoted) {
            root_props = get_props(quoted, "Props");
        }

        const current_video_source = video_wrapper_props?.children?.props?.playerState;

        let media_details = root_props?.children[0]?.props?.children[0]?.props?.mediaDetails;
        let media_details_quoted = root_props?.children[2]?.props?.tweet?.extended_entities?.media;
        if (quoted) {
            media_details_quoted = root_props?.children?.[0]?.[0]?.props?.children?.[1]?.props?.children?.[4]?.props?.children?.props?.mediaDetails;
        }

        if (!media_details && !media_details_quoted) {
            if (handle_media_grid_fallback(e)) return;
            return;
        }

        media_details ??= media_details_quoted;
        const owner_tweet = get_media_owner_tweet(root_props, media_details);
        const screen_name = get_screen_name(owner_tweet);
        const tweet_id = get_tweet_id(owner_tweet);

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const video_elem = img.querySelector("video");
        if (video_elem) {
            video_elem.pause();
            video_elem.muted = true;
        }

        let is_send = false;
        for (let index = 0; index < media_details.length; index++) {
            const media = media_details[index];
            if (img?.src?.match(media.media_url_https?.replaceAll(/.jpg|.png/g, ""))) {
                dispatch_media_info(media_details, index, screen_name, tweet_id);
                is_send = true;
                break;
            } else if (current_video_source?.posterImage === media?.media_url_https) {
                dispatch_media_info(media_details, index, screen_name, tweet_id);
                is_send = true;
                break;
            }
        }

        if (!is_send) {
            dispatch_media_info(media_details, 0, screen_name, tweet_id);
        }
    }, true);

    function dispatch_media_info(media_info, selected_index, screen_name, tweet_id) {
        window.parent.document.dispatchEvent(new CustomEvent('opd_send_media_info', {
            bubbles: true,
            composed: true,
            detail: JSON.stringify({
                token: opd_send_media_info_token,
                media_info: media_info,
                selected_index: selected_index,
                screen_name: screen_name,
                tweet_id: tweet_id
            })
        }));
    }

    function handle_media_grid_fallback(event) {
        const status_anchor = event.target.closest('a[href*="/status/"]');
        if (!status_anchor) return false;

        const status_href = status_anchor.getAttribute("href");
        if (!status_href) return false;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();

        window.parent.document.dispatchEvent(new CustomEvent('opd_send_media_info', {
            bubbles: true,
            composed: true,
            detail: JSON.stringify({
                token: opd_send_media_info_token,
                status_url: new URL(status_href, location.origin).toString(),
                selected_index: get_selected_media_index(status_href)
            })
        }));
        return true;
    }

    function get_selected_media_index(status_href) {
        const photo_match = status_href.match(/\/photo\/(\d+)/);
        if (photo_match) return Math.max(Number(photo_match[1]) - 1, 0);
        return 0;
    }

    function get_props(elem, type) {
        if (!elem) return null;
        const prop_type = type === "Props" ? type : "Fiber";
        const propsKey = Object.getOwnPropertyNames(elem).find((k) => k.includes(`__react${prop_type}$`));
        return propsKey ? elem[propsKey] : null;
    }

    function get_screen_name(tweet) {
        return tweet?.user?.screen_name
            ?? tweet?.core?.user_result?.result?.legacy?.screen_name
            ?? tweet?.core?.user_results?.result?.legacy?.screen_name
            ?? tweet?.user_result?.result?.legacy?.screen_name
            ?? tweet?.user_results?.result?.legacy?.screen_name
            ?? tweet?.author?.legacy?.screen_name
            ?? tweet?.legacy?.retweeted_status_result?.result?.core?.user_result?.result?.legacy?.screen_name
            ?? null;
    }

    function get_tweet_id(tweet) {
        return tweet?.rest_id
            ?? tweet?.id_str
            ?? tweet?.legacy?.id_str
            ?? null;
    }
    function get_status_url_parts(status_url){
        try {
            const url = new URL(status_url ?? location.href, location.origin);
            const match = url.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
            if (!match) return {screen_name: null, tweet_id: null};
            return {screen_name: match[1], tweet_id: match[2]};
        } catch (error) {
            return {screen_name: null, tweet_id: null};
        }
    }

    function get_media_owner_tweet(props, media_details) {
        const seen = new WeakSet();
        function normalize_candidate(candidate) {
            return candidate?.tweet_results?.result
                ?? candidate?.result
                ?? candidate?.tweet
                ?? candidate;
        }
        function has_target_media(candidate) {
            return candidate?.extended_entities?.media === media_details
                || candidate?.legacy?.extended_entities?.media === media_details
                || candidate?.mediaDetails === media_details;
        }
        function search(value, depth) {
            if (!value || depth > 10) return null;
            if (typeof value !== "object") return null;
            if (seen.has(value)) return null;
            seen.add(value);

            const candidate = normalize_candidate(value);
            if (has_target_media(candidate)) return candidate;

            for (const key of Object.keys(value)) {
                const result = search(value[key], depth + 1);
                if (result) return result;
            }
            return null;
        }
        return search(props, 0);
    }

    function collect_current_status_media(selected_index) {
        let root_props = get_props(document.querySelector('div[aria-labelledby][id]'), "Props");
        if (!root_props) {
            const status_link = document.querySelector('a[href*="/status/"][role="link"]');
            root_props = get_props(status_link, "Props");
        }
        if (!root_props) return false;

        let media_details = root_props?.children[0]?.props?.children[0]?.props?.mediaDetails;
        let media_details_quoted = root_props?.children[2]?.props?.tweet?.extended_entities?.media;
        media_details ??= media_details_quoted;
        if (!media_details) return false;

        const owner_tweet = get_media_owner_tweet(root_props, media_details);
        const status_url_parts = get_status_url_parts(opd_status_url_fallback);
        const screen_name = get_screen_name(owner_tweet) ?? status_url_parts.screen_name;
        const tweet_id = get_tweet_id(owner_tweet) ?? status_url_parts.tweet_id;
        const safe_index = Math.min(Math.max(selected_index ?? 0, 0), media_details.length - 1);
        dispatch_media_info(media_details, safe_index, screen_name, tweet_id);
        return true;
    }

    document.addEventListener('opd_send_media_info_init', (e) => {
        const detail = JSON.parse(e.detail);
        opd_send_media_info_token = detail.token;
    }, true);

    document.addEventListener('opd_media_viewer_collect', (e) => {
        const detail = JSON.parse(e.detail);
        if (detail.token !== opd_send_media_info_token) return;
        opd_status_url_fallback = detail.status_url ?? null;

        let retry_count = 0;
        const collect = () => {
            if (collect_current_status_media(detail.selected_index ?? 0)) return;
            retry_count += 1;
            if (retry_count >= 20) return;
            setTimeout(collect, 300);
        };
        collect();
    }, true);

    document.addEventListener('opd_media_viewer_shotcut', (e) => {
        const detail = JSON.parse(e.detail);
        if (detail.token !== opd_send_media_info_token) return;
        is_alt_pressed = detail.keys.alt;
    }, true);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Alt') is_alt_pressed = true;
    });
    document.addEventListener('keyup', (event) => {
        if (event.key === 'Alt') is_alt_pressed = false;
    });
})();
