// 카카오 JS SDK - 공유 버튼·탈퇴 때만 불러옴, 로그인은 Supabase OAuth가 처리
const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";

type KakaoLink = { mobileWebUrl: string; webUrl: string };

type KakaoSdk = {
  isInitialized: () => boolean;
  init: (key: string) => void;
  Auth: { setAccessToken: (token: string) => void };
  API: {
    request: (options: { url: string }) => Promise<unknown>;
  };
  Share: {
    sendDefault: (options: {
      objectType: "feed";
      content: {
        title: string;
        description: string;
        imageUrl: string;
        link: KakaoLink;
      };
      buttons: { title: string; link: KakaoLink }[];
    }) => void;
  };
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

export const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;

let loading: Promise<KakaoSdk> | null = null;

function loadSdk(): Promise<KakaoSdk> {
  if (window.Kakao) return Promise.resolve(window.Kakao);
  loading ??= new Promise<KakaoSdk>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onload = () =>
      window.Kakao ? resolve(window.Kakao) : reject(new Error("kakao"));
    script.onerror = () => reject(new Error("kakao"));
    document.head.append(script);
  }).catch((e) => {
    // 다음 시도에서 다시 불러오게
    loading = null;
    throw e;
  });
  return loading;
}

/** 공유 창이 열릴 때 미리 불러와 둠 - 누른 뒤 기다리면 Safari가 공유 창을 팝업으로 막음 */
export function preloadKakao() {
  if (KAKAO_KEY) loadSdk().then(initKakao, () => {});
}

function initKakao(kakao: KakaoSdk) {
  if (!kakao.isInitialized() && KAKAO_KEY) kakao.init(KAKAO_KEY);
}

export async function shareToKakao({
  title,
  url,
}: {
  title: string;
  url: string;
}) {
  const kakao = await loadSdk();
  initKakao(kakao);
  const link = { mobileWebUrl: url, webUrl: url };
  kakao.Share.sendDefault({
    objectType: "feed",
    content: {
      title,
      description: "gagufit으로 배치한 방이에요",
      imageUrl: `${url}/opengraph-image`,
      link,
    },
    buttons: [{ title: "방 보기", link }],
  });
}

/** 클릭 직후 비동기로 만든 글자도 복사 - Safari는 클릭 뒤 await하면 막아서 글자를 약속으로 넘김 */
export async function copyText(text: Promise<string>) {
  try {
    if (typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })),
        }),
      ]);
      return;
    }
  } catch {
    // 아래 writeText로 다시 시도
  }
  await navigator.clipboard.writeText(await text);
}

const UNLINK_URL = "https://kapi.kakao.com/v1/user/unlink";

/** 카카오 연결 끊기 - 사용자 액세스 토큰만 씀(Admin 키 없음), 브라우저 호출이 막히면 JS SDK로 다시 시도, 실패하면 false */
export async function unlinkKakao(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch(UNLINK_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return res.ok;
  } catch {
    // CORS 등으로 막힘 - 아래 SDK로
  }
  if (!KAKAO_KEY) return false;
  try {
    const kakao = await loadSdk();
    initKakao(kakao);
    kakao.Auth.setAccessToken(accessToken);
    await kakao.API.request({ url: "/v1/user/unlink" });
    return true;
  } catch {
    return false;
  }
}
