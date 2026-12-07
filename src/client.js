/**
 * dsh-ptc-cordis-preset — browser half (hand-written ModuleLoader bundle).
 *
 * One job: the SETTINGS CARD — registers the Plugins-page bundle-config card
 * (plugins.bundle.config, keyed by the package name).
 * The Plugins tab dispatches the intersection of Host-served namespaces and
 * registered cards. Since v0.28.0 the only knob left is 「Plugin cooperation」:
 * the dedupe switch mirrored from dsh-gitbash-shell's own row (only rendered
 * while the peer is present). The preset-capabilities fold and its
 * pythonRuntime knob were removed with the upstream CPython backend
 * (dsh 0.2.3-alpha.4). Hand-drawn collapsible section (header always visible,
 * body mounted only while open; the ui-primitives entry reachable from the
 * restricted require does not expose a disclosure component).
 * This bundle only renders and writes; the Host half owns the registration.
 *
 * SLOT REGISTRATION CONTRACT (the dsh-agent-lang / dsh-better-workspace
 * pattern, verified live): arbitrary objects do NOT reach the component
 * through top-level registration options — only the protocol fields do
 * (locale binds the t seat) and an inject FACTORY's returned members become
 * props. The bound settings scope rides through the inject factory as a
 * PLAIN member; the card reads it via getSnapshot() per render and refreshes
 * with a local tick after each write.
 *
 * Hand-written bundle rules (no build step in this repo):
 *   - ONE window.__ModuleLoader__.load({...}) call, id = package name;
 *   - require restricted to the client-module BASELINE whitelist:
 *     react and @deepseek-ai/dsh-client-ui-primitives only (smoke-enforced);
 *   - plain React.createElement, no JSX/TS; components defined at module
 *     level so parent re-renders never remount them;
 *   - dsh.client.inject in package.json lists the packages that must load
 *     first so locale / slots / settings exist when this applies.
 */
window.__ModuleLoader__.load({
	id: "dsh-ptc-cordis-preset",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var React = require("react");
		var ui = require("@deepseek-ai/dsh-client-ui-primitives");

		var E = React.createElement;
		var useState = React.useState;
		var useEffect = React.useEffect;

		var TAG = "[dsh-ptc-cordis-preset]";
		var NS = "ptc-cordis";
		var DICT_NS = "ptcCordis";
		/* The dedupe switch lives on dsh-gitbash-shell's OWN profile entry
		   (v0.14.0): one state, two cards. Their card renders it from their row
		   Config, this card binds the same entry through configForms and writes
		   the same field, so the two are never two copies. */
		var PEER_NS = "gitbash-shell";
		var PEER_FIELD = "suppressPeerCordis";

		// ── locale dictionaries (key sets must stay aligned; smoke-enforced) ──
		// zh/en ship with DSH; every other language lives in LOCALES below, one entry
		// per language, each behind a marker comment naming its tag. EVERY dictionary
		// must carry the same key set as zh: a key missing from a dictionary falls
		// back to English at lookup time, so an omission shows up as a half-translated
		// card instead of failing loudly.

		var zh = {
			"title": "PTC 创造模式",
			"sec.peer": "插件联动",
			"error": "写入失败",
			"peer.label": "与 dsh-gitbash-shell 去重",
			"peer.on": "去重",
			"peer.off": "保留两个（默认）",
			"peer.hint": "dsh-gitbash-shell 同装时，它还会注册一个「创造模式 · Git Bash」，与本预设（联动后已是 Git Bash 版）指向同一件事。开启去重后它不再注册那一条；默认关闭，保持现状。此开关就是 dsh-gitbash-shell 设置卡上的同一个开关——两处共享同一份状态，任一侧改动另一侧立即同步。仅在已安装 dsh-gitbash-shell 时显示。",
		};

		var en = {
			"title": "PTC Creation mode",
			"sec.peer": "Plugin cooperation",
			"error": "Write failed",
			"peer.label": "Deduplicate with dsh-gitbash-shell",
			"peer.on": "Deduplicate",
			"peer.off": "Keep both (default)",
			"peer.hint": "With dsh-gitbash-shell installed it also registers a 「Creation Mode · Git Bash」 entry, which covers the same ground as this preset (a Git Bash build while the cooperation is active). Deduplication stops it registering that entry; the default keeps today's behaviour. This switch IS the one on dsh-gitbash-shell's settings card — both sides share a single state, so a change on either side updates both at once. Shown only while dsh-gitbash-shell is installed.",
		};

		/* Third-language dictionaries, keyed by lowercase BCP-47 tag. Every entry
		   must carry the SAME key set as zh: a key missing from a dictionary falls
		   back to English at lookup time, and tests/smoke.mjs enforces the equality
		   so a new string cannot land in zh and en alone. Each entry sits behind a
		   marker comment naming its tag (the dsh-ide-git convention) so the guard
		   test can slice the blocks without parsing this file. Adding a language is
		   one entry here and nothing else — every dictionary also rides the DSH
		   locale registry below, so host-side consumers read the same copy the card
		   does. Machine-assisted translation: community corrections are welcome. */

		var LOCALES = {
			/* locale: zh-hk */
			"zh-hk": {
				"title": "PTC 創造模式",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "同 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "兩個都保留（預設）",
				"peer.hint": "同裝 dsh-gitbash-shell 嗰陣，佢仲會註冊一個「創造模式 · Git Bash」，同本 preset（聯動之後已經係 Git Bash 版）指向同一件事。開啟去重之後佢就唔會再註冊嗰一條；預設關閉，維持現狀。呢個開關就係 dsh-gitbash-shell 設定卡上嘅同一個開關——兩處共享同一份狀態，任一邊改動另一邊即刻同步。只會喺已安裝 dsh-gitbash-shell 嘅時候顯示。",
			},
			/* locale: zh-tw */
			"zh-tw": {
				"title": "PTC 創造模式",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "與 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "保留兩者（預設）",
				"peer.hint": "同時安裝 dsh-gitbash-shell 時，它還會註冊一個「創造模式 · Git Bash」，與本 preset（聯動後已是 Git Bash 版）指向同一件事。開啟去重後它不再註冊該條目；預設關閉，保持現狀。此開關就是 dsh-gitbash-shell 設定卡上的同一個開關——兩處共享同一份狀態，任一側改動另一側立即同步。僅在已安裝 dsh-gitbash-shell 時顯示。",
			},
			/* locale: zh-mo */
			"zh-mo": {
				"title": "PTC 創造模式",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "同 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "兩個都保留（預設）",
				"peer.hint": "同裝 dsh-gitbash-shell 嗰陣，佢仲會註冊一個「創造模式 · Git Bash」，同本 preset（聯動之後已經係 Git Bash 版）指向同一件事。開啟去重之後佢就唔會再註冊嗰一條；預設關閉，維持現狀。呢個開關就係 dsh-gitbash-shell 設定卡上嘅同一個開關——兩處共享同一份狀態，任一邊改動另一邊即刻同步。只會喺已安裝 dsh-gitbash-shell 嘅時候顯示。",
			},
			/* locale: ja */
			ja: {
				"title": "PTC 作成モード",
				"sec.peer": "プラグイン連携",
				"error": "書き込みに失敗しました",
				"peer.label": "dsh-gitbash-shell と重複を解消",
				"peer.on": "重複を解消",
				"peer.off": "両方を残す（既定）",
				"peer.hint": "dsh-gitbash-shell を併用していると、同プラグインは「作成モード · Git Bash」も登録します。これは本プリセット（連動後は Git Bash 版）と同じものを指します。重複を解消すると、その項目は登録されなくなります。既定では無効のまま、現状の挙動を維持します。このスイッチは dsh-gitbash-shell の設定カードにあるものと同一で、両者は一つの状態を共有するため、どちらかで変更すればもう一方にも即座に反映されます。dsh-gitbash-shell がインストールされているときだけ表示されます。",
			},
			/* locale: ko */
			ko: {
				"title": "PTC 크리에이션 모드",
				"sec.peer": "플러그인 연동",
				"error": "쓰기 실패",
				"peer.label": "dsh-gitbash-shell과 중복 제거",
				"peer.on": "중복 제거",
				"peer.off": "둘 다 유지(기본값)",
				"peer.hint": "dsh-gitbash-shell을 함께 설치하면 그 플러그인은 '크리에이션 모드 · Git Bash' 항목도 등록합니다. 이는 이 preset(연동 후에는 Git Bash 버전)과 같은 대상을 가리킵니다. 중복 제거를 켜면 그 항목을 더 이상 등록하지 않습니다. 기본값은 꺼짐이며 현재 동작을 그대로 유지합니다. 이 스위치는 dsh-gitbash-shell 설정 카드에 있는 것과 동일한 스위치로, 양쪽이 하나의 상태를 공유하므로 어느 쪽에서 바꾸든 다른 쪽에 즉시 반영됩니다. dsh-gitbash-shell이 설치되어 있을 때만 표시됩니다.",
			},
			/* locale: de */
			de: {
				"title": "PTC-Kreativmodus",
				"sec.peer": "Plugin-Kooperation",
				"error": "Schreiben fehlgeschlagen",
				"peer.label": "Mit dsh-gitbash-shell deduplizieren",
				"peer.on": "Deduplizieren",
				"peer.off": "Beide behalten (Standard)",
				"peer.hint": "Ist dsh-gitbash-shell ebenfalls installiert, registriert es zusätzlich einen Eintrag „Kreativmodus · Git Bash“, der dasselbe abdeckt wie dieses Preset (in der Zusammenarbeit die Git-Bash-Fassung). Die Deduplizierung verhindert, dass dieser Eintrag registriert wird; standardmäßig ist sie aus, das heutige Verhalten bleibt also erhalten. Dieser Schalter ist derselbe wie auf der Einstellungskarte von dsh-gitbash-shell – beide Seiten teilen einen Zustand, eine Änderung auf einer Seite wirkt sofort auf der anderen. Er wird nur angezeigt, solange dsh-gitbash-shell installiert ist.",
			},
			/* locale: fr */
			fr: {
				"title": "Mode Création PTC",
				"sec.peer": "Coopération entre plugins",
				"error": "Échec de l'écriture",
				"peer.label": "Dédoublonner avec dsh-gitbash-shell",
				"peer.on": "Dédoublonner",
				"peer.off": "Garder les deux (par défaut)",
				"peer.hint": "Lorsque dsh-gitbash-shell est installé, il enregistre aussi une entrée « mode Création · Git Bash », qui recouvre la même chose que ce preset (une version Git Bash une fois la coopération active). Le dédoublonnage l'empêche d'enregistrer cette entrée ; par défaut il est désactivé et le comportement actuel est conservé. Ce réglage est exactement le même que celui de la carte de réglages de dsh-gitbash-shell — les deux côtés partagent un seul état, donc une modification d'un côté se répercute immédiatement sur l'autre. Affiché uniquement lorsque dsh-gitbash-shell est installé.",
			},
			/* locale: ru */
			ru: {
				"title": "Режим создания PTC",
				"sec.peer": "Взаимодействие плагинов",
				"error": "Не удалось записать",
				"peer.label": "Убрать дублирование с dsh-gitbash-shell",
				"peer.on": "Убрать дублирование",
				"peer.off": "Оставить оба (по умолчанию)",
				"peer.hint": "Если установлен dsh-gitbash-shell, он дополнительно регистрирует пункт «режим создания · Git Bash», который указывает на то же самое, что и этот preset (при активной связке — сборка на Git Bash). Устранение дублирования не даёт ему регистрировать этот пункт; по умолчанию оно выключено, и текущее поведение сохраняется. Этот переключатель — тот же самый, что и на карточке настроек dsh-gitbash-shell: обе стороны используют одно состояние, поэтому изменение с любой стороны сразу отражается на другой. Показывается только при установленном dsh-gitbash-shell.",
			},
			/* locale: pt */
			pt: {
				"title": "Modo Criação PTC",
				"sec.peer": "Cooperação entre plugins",
				"error": "Falha ao gravar",
				"peer.label": "Deduplicar com dsh-gitbash-shell",
				"peer.on": "Deduplicar",
				"peer.off": "Manter ambos (padrão)",
				"peer.hint": "Com o dsh-gitbash-shell instalado, ele também registra uma entrada «modo Criação · Git Bash», que cobre o mesmo terreno deste preset (uma versão Git Bash quando a cooperação está ativa). A deduplicação impede que ele registre essa entrada; por padrão ela fica desligada e o comportamento atual é mantido. Este interruptor é o mesmo da tela de configurações do dsh-gitbash-shell — os dois lados compartilham um único estado, então uma mudança em qualquer lado atualiza o outro na hora. Só aparece quando o dsh-gitbash-shell está instalado.",
			},
			/* locale: it */
			it: {
				"title": "Modalità Creazione PTC",
				"sec.peer": "Collaborazione tra plugin",
				"error": "Scrittura non riuscita",
				"peer.label": "Deduplica con dsh-gitbash-shell",
				"peer.on": "Deduplica",
				"peer.off": "Mantieni entrambi (predefinito)",
				"peer.hint": "Con dsh-gitbash-shell installato, anche quest'ultimo registra una voce «modalità Creazione · Git Bash», che copre lo stesso terreno di questo preset (una versione Git Bash quando la cooperazione è attiva). La deduplicazione gli impedisce di registrare quella voce; per impostazione predefinita è disattivata e il comportamento attuale resta invariato. Questo interruttore è lo stesso presente nella scheda delle impostazioni di dsh-gitbash-shell: i due lati condividono un unico stato, quindi una modifica su un lato si riflette subito sull'altro. Viene mostrato solo se dsh-gitbash-shell è installato.",
			},
			/* locale: nl */
			nl: {
				"title": "PTC-creatiemodus",
				"sec.peer": "Plugin-samenwerking",
				"error": "Schrijven mislukt",
				"peer.label": "Dedupliceren met dsh-gitbash-shell",
				"peer.on": "Dedupliceren",
				"peer.off": "Beide behouden (standaard)",
				"peer.hint": "Als dsh-gitbash-shell ook is geïnstalleerd, registreert die ook een item 'creatiemodus · Git Bash', dat hetzelfde dekt als deze preset (na de samenwerking een Git Bash-variant). Deduplicatie voorkomt dat dat item wordt geregistreerd; standaard staat dit uit en blijft het huidige gedrag behouden. Deze schakelaar is dezelfde als op de instellingenkaart van dsh-gitbash-shell — beide kanten delen één status, dus een wijziging aan één kant werkt direct door aan de andere. Alleen zichtbaar zolang dsh-gitbash-shell is geïnstalleerd.",
			},
			/* locale: pl */
			pl: {
				"title": "Tryb tworzenia PTC",
				"sec.peer": "Współpraca wtyczek",
				"error": "Zapis nie powiódł się",
				"peer.label": "Deduplikacja z dsh-gitbash-shell",
				"peer.on": "Deduplikuj",
				"peer.off": "Zachowaj oba (domyślnie)",
				"peer.hint": "Gdy dsh-gitbash-shell jest również zainstalowany, rejestruje on dodatkowo pozycję „tryb tworzenia · Git Bash”, która pokrywa się z tym presetem (po włączeniu współpracy w wersji Git Bash). Deduplikacja powstrzymuje go przed rejestrowaniem tej pozycji; domyślnie jest wyłączona i zachowuje obecne zachowanie. Ten przełącznik to ten sam przełącznik co na karcie ustawień dsh-gitbash-shell — obie strony współdzielą jeden stan, więc zmiana po jednej stronie natychmiast aktualizuje drugą. Widoczny tylko wtedy, gdy dsh-gitbash-shell jest zainstalowany.",
			},
			/* locale: sv */
			sv: {
				"title": "PTC-skaparläge",
				"sec.peer": "Samarbete mellan tillägg",
				"error": "Skrivning misslyckades",
				"peer.label": "Deduplicera mot dsh-gitbash-shell",
				"peer.on": "Deduplicera",
				"peer.off": "Behåll båda (standard)",
				"peer.hint": "Om dsh-gitbash-shell också är installerat registrerar det dessutom en post ”skaparläget · Git Bash”, som täcker samma sak som den här preseten (en Git Bash-variant när samverkan är aktiv). Dedupliceringen hindrar det från att registrera den posten; som standard är den av och dagens beteende behålls. Den här växeln är samma växel som på dsh-gitbash-shells inställningskort — båda sidor delar ett enda tillstånd, så en ändring på ena sidan slår igenom direkt på den andra. Visas bara när dsh-gitbash-shell är installerat.",
			},
			/* locale: tr */
			tr: {
				"title": "PTC Oluşturma modu",
				"sec.peer": "Eklenti işbirliği",
				"error": "Yazma başarısız",
				"peer.label": "dsh-gitbash-shell ile yinelenenleri kaldırma",
				"peer.on": "Yinelenenleri kaldır",
				"peer.off": "İkisini de koru (varsayılan)",
				"peer.hint": "dsh-gitbash-shell de kuruluysa «Oluşturma modu · Git Bash» adlı bir kayıt daha ekler; bu kayıt bu preset ile aynı şeyi kapsar (işbirliği etkinken Git Bash sürümü). Yinelenenleri kaldırma, o kaydı eklemesini engeller; varsayılan olarak kapalıdır ve mevcut davranış korunur. Bu anahtar, dsh-gitbash-shell ayar kartındaki anahtarın aynısıdır — iki taraf tek bir durumu paylaşır, dolayısıyla bir taraftaki değişiklik diğerine anında yansır. Yalnızca dsh-gitbash-shell kurulu olduğunda gösterilir.",
			},
			/* locale: id */
			id: {
				"title": "Mode Kreasi PTC",
				"sec.peer": "Kolaborasi plugin",
				"error": "Gagal menulis",
				"peer.label": "Hilangkan duplikasi dengan dsh-gitbash-shell",
				"peer.on": "Hilangkan duplikasi",
				"peer.off": "Pertahankan keduanya (bawaan)",
				"peer.hint": "Jika dsh-gitbash-shell juga terpasang, plugin itu turut mendaftarkan entri «mode Kreasi · Git Bash» yang mencakup hal yang sama dengan preset ini (versi Git Bash saat kerja sama aktif). Menghilangkan duplikasi membuatnya tidak lagi mendaftarkan entri tersebut; secara bawaan opsi ini nonaktif dan perilaku saat ini dipertahankan. Tombol ini adalah tombol yang sama dengan yang ada di kartu pengaturan dsh-gitbash-shell — kedua sisi berbagi satu status, sehingga perubahan di salah satu sisi langsung tersinkron ke sisi lain. Hanya ditampilkan saat dsh-gitbash-shell terpasang.",
			},
			/* locale: vi */
			vi: {
				"title": "Chế độ Sáng tạo PTC",
				"sec.peer": "Liên kết giữa plugin",
				"error": "Ghi thất bại",
				"peer.label": "Loại bỏ trùng lặp với dsh-gitbash-shell",
				"peer.on": "Loại bỏ trùng lặp",
				"peer.off": "Giữ cả hai (mặc định)",
				"peer.hint": "Khi cài kèm dsh-gitbash-shell, plugin này còn đăng ký thêm một mục «chế độ Sáng tạo · Git Bash», vốn bao trùm cùng nội dung với preset này (bản Git Bash khi đã bật phối hợp). Bật loại bỏ trùng lặp thì nó không đăng ký mục đó nữa; mặc định là tắt, giữ nguyên hành vi hiện tại. Công tắc này chính là công tắc trên thẻ cài đặt của dsh-gitbash-shell — hai bên dùng chung một trạng thái, nên thay đổi ở bên nào cũng đồng bộ ngay sang bên kia. Chỉ hiển thị khi đã cài dsh-gitbash-shell.",
			},
			/* locale: ar */
			ar: {
				"title": "وضع الإنشاء PTC",
				"sec.peer": "التعاون بين الإضافات",
				"error": "فشل الكتابة",
				"peer.label": "إزالة التكرار مع dsh-gitbash-shell",
				"peer.on": "إزالة التكرار",
				"peer.off": "الإبقاء على الاثنين (افتراضي)",
				"peer.hint": "عند تثبيت dsh-gitbash-shell معه، يسجّل هذا الأخير أيضًا مدخلًا «وضع الإنشاء · Git Bash» يغطي الشيء نفسه الذي يغطيه هذا الإعداد المسبق (نسخة Git Bash عند تفعيل التعاون). تفعيل إزالة التكرار يمنعه من تسجيل ذلك المدخل؛ وهو معطّل افتراضيًا للحفاظ على السلوك الحالي. هذا المفتاح هو نفسه الموجود في بطاقة إعدادات dsh-gitbash-shell — الجانبان يتشاركان الحالة نفسها، فأي تغيير في أحدهما ينعكس فورًا على الآخر. لا يظهر إلا عند تثبيت dsh-gitbash-shell.",
			},
			/* locale: hi */
			hi: {
				"title": "PTC क्रिएशन मोड",
				"sec.peer": "प्लगइन सहयोग",
				"error": "लिखना विफल रहा",
				"peer.label": "dsh-gitbash-shell के साथ डुप्लीकेट हटाएँ",
				"peer.on": "डुप्लीकेट हटाएँ",
				"peer.off": "दोनों रखें (डिफ़ॉल्ट)",
				"peer.hint": "dsh-gitbash-shell भी इंस्टॉल होने पर वह एक और प्रविष्टि «क्रिएशन मोड · Git Bash» रजिस्टर करता है, जो इस preset के समान ही चीज़ को कवर करती है (सहयोग सक्रिय होने पर Git Bash संस्करण)। डुप्लीकेट हटाने पर वह यह प्रविष्टि रजिस्टर नहीं करता; डिफ़ॉल्ट रूप से यह बंद रहता है और मौजूदा व्यवहार बना रहता है। यह स्विच dsh-gitbash-shell के सेटिंग कार्ड वाला ही स्विच है — दोनों तरफ़ एक ही स्थिति साझा होती है, इसलिए किसी एक तरफ़ बदलाव दूसरी तरफ़ तुरंत दिखता है। यह केवल तभी दिखता है जब dsh-gitbash-shell इंस्टॉल हो।",
			},
			/* locale: th */
			th: {
				"title": "โหมดสร้างสรรค์ PTC",
				"sec.peer": "ความร่วมมือระหว่างปลั๊กอิน",
				"error": "เขียนไม่สำเร็จ",
				"peer.label": "ตัดรายการซ้ำกับ dsh-gitbash-shell",
				"peer.on": "ตัดรายการซ้ำ",
				"peer.off": "เก็บทั้งสองไว้ (ค่าเริ่มต้น)",
				"peer.hint": "เมื่อติดตั้ง dsh-gitbash-shell ไว้ด้วย ปลั๊กอินนั้นจะลงทะเบียนรายการ 'โหมดสร้างสรรค์ · Git Bash' เพิ่มอีกหนึ่งรายการ ซึ่งครอบคลุมสิ่งเดียวกันกับ preset นี้ (เวอร์ชัน Git Bash เมื่อเปิดการทำงานร่วมกัน) การตัดรายการซ้ำจะทำให้ไม่ลงทะเบียนรายการนั้น ส่วนค่าเริ่มต้นคือปิดไว้และคงพฤติกรรมเดิมไว้ สวิตช์นี้เป็นสวิตช์เดียวกันกับที่อยู่บนการ์ดตั้งค่าของ dsh-gitbash-shell — ทั้งสองฝั่งใช้สถานะร่วมกัน ดังนั้นการเปลี่ยนที่ฝั่งใดฝั่งหนึ่งจะซิงก์ไปอีกฝั่งทันที จะแสดงเฉพาะเมื่อติดตั้ง dsh-gitbash-shell แล้วเท่านั้น",
			},
		};

		/** Own-property probe: a dictionary must never answer from Object.prototype. */
		function hasOwnKey(bag, key) {
			return Object.prototype.hasOwnProperty.call(bag, key);
		}

		/* Resolve one locale tag against what this plugin ships: the exact tag, then
		   the primary subtag, then English. Chinese is special-cased because the
		   traditional variants are shipped while a bare zh-hant-* is not spelled out. */
		function dictionaryFor(active) {
			var raw = active === undefined || active === null || active === "" ? "en" : String(active);
			var tag = raw.toLowerCase().replace(/_/g, "-");
			var primary = tag.split("-")[0];
			if (primary === "zh") {
				if (hasOwnKey(LOCALES, tag)) return LOCALES[tag];
				if (tag.indexOf("hant") >= 0 || tag === "zh-hk" || tag === "zh-mo" || tag === "zh-tw") {
					return hasOwnKey(LOCALES, "zh-hk") ? LOCALES["zh-hk"] : zh;
				}
				return zh;
			}
			if (hasOwnKey(LOCALES, primary)) return LOCALES[primary];
			return en;
		}

		/* The active locale tag, read fresh every time: DSH's language preference
		   switches live (the host-backed preference wins over the browser), so a value
		   captured once at activation would keep answering in the language that
		   happened to be active when this bundle loaded. */
		function activeLocaleOf(ctx) {
			var active = "";
			try {
				var locale = ctx.get("locale");
				if (locale !== undefined && typeof locale.getSnapshot === "function") {
					var snapshot = locale.getSnapshot();
					if (snapshot !== null && typeof snapshot === "object" && typeof snapshot.active === "string") active = snapshot.active;
				}
			} catch (error) { /* fall back to the browser language below */ }
			if (active === "" && typeof navigator === "object" && navigator !== null && typeof navigator.language === "string") active = navigator.language;
			return active;
		}

		/* A live lookup: the dictionary is picked per call and cached under the tag it
		   was picked for, so a language switch costs one string compare per string.
		   Falling back to en — kept key-complete on purpose — means an unsupported
		   language reads English, never a raw key. */
		function translatorOf(ctx) {
			var cachedTag = null;
			var cachedDict = null;
			return function (key) {
				var tag = activeLocaleOf(ctx);
				if (tag !== cachedTag) {
					cachedTag = tag;
					cachedDict = dictionaryFor(tag);
				}
				if (hasOwnKey(cachedDict, key)) return cachedDict[key];
				return hasOwnKey(en, key) ? en[key] : key;
			};
		}

		// ── styles (pc- prefixed; tokens mirror PluginCard.module.css) ──────────

		var STYLE_ID = "dsh-ptc-cordis-preset-style";

		var CSS = [
			".pc-card{list-style:none;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-3);transition:border-color .16s,background .16s}",
			".pc-pageCard{max-width:640px}",
			".pc-headerFlat{cursor:default}",
			".pc-pageBody{display:flex;flex-direction:column;gap:12px;padding:0 0 8px}",
			".pc-card:hover{border-color:var(--dsw-alias-label-dimmed)}",
			".pc-card.pc-open{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}",
			".pc-header{width:100%;appearance:none;border:0;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer;display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:12px}",
			".pc-header:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}",
			".pc-headText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}",
			".pc-name{font-size:15px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary)}",
			".pc-desc{font-size:13px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}",
			".pc-chevron{flex:none;color:var(--dsw-alias-label-tertiary);transition:transform .16s}",
			".pc-chevron.pc-chevronOpen{transform:rotate(180deg)}",
			".pc-body{display:flex;flex-direction:column;gap:12px;padding:4px 16px 16px;max-width:640px}",
			".pc-row{display:flex;align-items:baseline;gap:8px;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-secondary)}",
			".pc-rowLabel{flex:none;color:var(--dsw-alias-label-tertiary)}",
			".pc-seg{display:flex;gap:8px;flex-wrap:wrap}",
			".pc-segBtn{appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;padding:6px 12px;cursor:pointer;transition:border-color .16s,color .16s}",
			".pc-segBtn:hover{border-color:var(--dsw-alias-label-dimmed)}",
			".pc-segBtn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}",
			".pc-segBtn.pc-segActive{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}",
			".pc-hint{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-tertiary)}",
			".pc-error{margin:0;font-size:12px;color:var(--dsw-alias-status-danger, #e5484d)}",
			".pc-fold{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:4px 12px 12px;background:var(--dsw-alias-bg-layer-1,transparent)}",
			".pc-fold .pc-stack{padding-top:10px}",
			".pc-foldHead{display:flex;align-items:center;gap:8px;width:100%;appearance:none;background:none;border:0;padding:6px 0;font:inherit;font-size:13px;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-secondary);cursor:pointer;text-align:left}",
			".pc-foldHead:hover{color:var(--dsw-alias-label-primary)}",
			".pc-foldChevron{flex:none;display:inline-block;color:var(--dsw-alias-label-tertiary);transition:transform .16s}",
			".pc-foldChevron.pc-foldChevronOpen{transform:rotate(90deg)}",
			".pc-foldTitle{min-width:0;overflow-wrap:anywhere}",
		].join("\n");

		function ensureStyles() {
			try {
				if (typeof document === "undefined" || typeof document.getElementById !== "function") return function () {};
				if (document.getElementById(STYLE_ID)) return function () {};
				var style = document.createElement("style");
				style.id = STYLE_ID;
				style.textContent = CSS;
				document.head.appendChild(style);
				return function () {
					try {
						if (style.parentNode) style.parentNode.removeChild(style);
					} catch (error) { /* best effort */ }
				};
			} catch (error) {
				return function () {};
			}
		}

		/** Defensive primitives lookup: an unknown icon name degrades to a text chevron. */
		function icon(name) {
			try {
				var component = ui && ui[name];
				return typeof component === "function" ? component : null;
			} catch (error) {
				return null;
			}
		}

		// ── error boundary (the QuietBoundary pattern) ───────────────────────────

		/** A render failure degrades THIS card, never the settings page. */
		function QuietBoundary(props) {}
		QuietBoundary.prototype = Object.create(React.Component.prototype);
		QuietBoundary.prototype.constructor = QuietBoundary;
		QuietBoundary.state = { failed: false };
		QuietBoundary.getDerivedStateFromError = function () { return { failed: true } };
		QuietBoundary.prototype.componentDidCatch = function (error) {
			console.warn(TAG + " settings card render failed:", error && error.message ? error.message : error);
		};
		QuietBoundary.prototype.render = function () {
			if (this.state && this.state.failed) return null;
			return this.props.children;
		};

		// ── locale subscription ─────────────────────────────────────────────────

		/* DSH's locale service notifies on every snapshot change, and its own
		   components re-render on that. This card is not one of DSH's components, so
		   it subscribes for itself: a language switch then repaints the card instead
		   of waiting for the next page load. The t handed down is the live translator,
		   so that repaint already resolves the new dictionary. */
		function LocaleLive(props) {
			var tickState = useState(0);
			var setTick = tickState[1];
			void tickState[0];

			useEffect(function () {
				var locale;
				try {
					locale = props.ctx === undefined ? undefined : props.ctx.get("locale");
				} catch (error) { locale = undefined; }
				if (locale === undefined || typeof locale.subscribe !== "function") return undefined;
				var unsubscribe = locale.subscribe(function () { setTick(function (value) { return value + 1; }); });
				return typeof unsubscribe === "function" ? unsubscribe : undefined;
			}, []);

			return E(SettingsCard, { t: props.t, scope: props.scope, ctx: props.ctx, view: props.view });
		}

		// ── settings card (module-level component) ───────────────────────────────

		/**
		 * The Settings → Plugins card. t is the LIVE translator: it arrives as a
		 * PLAIN prop from the inject factory (which also carries the bound scope),
		 * and every call resolves the dictionary of whatever locale is active at
		 * that moment. The registration's locale field still binds the seat for
		 * the kit. The snapshot is read per render; each write bumps a local tick
		 * so the card re-reads without an external-store hook adapter.
		 */
		function SettingsCard(props) {
			var t = typeof props.t === "function" ? props.t : function (key) { return key; };

			var openState = useState(false);
			var open = openState[0];
			var setOpen = openState[1];

			var errorState = useState("");
			var error = errorState[0];
			var setError = errorState[1];

			var tickState = useState(0);
			var tick = tickState[0];
			var bumpTick = tickState[1];
			void tick;

			var scope = props.scope;

			/* The dedupe switch is dsh-gitbash-shell's OWN row setting (v0.14.0):
			   this card binds THAT entry through configForms and renders it here,
			   so the two cards share one state instead of mirroring two copies
			   (their card writes the same field, the shared mirror pushes it back
			   through subscribe). Absent — and therefore not drawn — on old hosts
			   (no configForms), while the peer is not installed, or before the
			   peer's row reaches the mirror. */
			var peerState = useState(null);
			var peer = peerState[0];
			var setPeer = peerState[1];

			useEffect(function () {
				var forms;
				try {
					forms = props.ctx === undefined ? undefined : props.ctx.get("configForms");
				} catch (error_) { forms = undefined; }
				if (forms === undefined || forms === null || typeof forms.get !== "function") return undefined;
				var form;
				try { form = forms.get(PEER_NS); } catch (error_) { return undefined; }
				if (form === undefined || form === null || typeof form.getSnapshot !== "function") return undefined;
				setPeer(form);
				if (typeof form.subscribe !== "function") return undefined;
				var unsubscribe = form.subscribe(function () { bumpTick(function (n) { return n + 1; }); });
				return typeof unsubscribe === "function" ? unsubscribe : undefined;
			}, []);

			/* The foldable sections, v0.38.4-style and HAND-DRAWN: the official
			   disclosure component was never reachable through this bundle's
			   restricted ui-primitives require (the icon lookup there comes back
			   null), and every attempt silently degraded to a flat title pile on
			   the real machine — the dsh-gitbash-shell v0.38.4 lesson. Fold state
			   is one plain object; every section starts collapsed. */
			var foldsState = useState({});
			var folds = foldsState[0];
			var setFolds = foldsState[1];

			var snap = { status: "unavailable" };
			try {
				if (scope && typeof scope.getSnapshot === "function") snap = scope.getSnapshot();
			} catch (error_) { /* keep unavailable */ }

			/* Peer row: rendered only while the peer's entry is actually served. */
			var peerSnap = { status: "unavailable" };
			try {
				if (peer && typeof peer.getSnapshot === "function") peerSnap = peer.getSnapshot();
			} catch (error_) { /* keep unavailable */ }
			var peerReady = peerSnap.status === "ready";
			var peerDedupe = !!(peerReady && peerSnap.value && peerSnap.value[PEER_FIELD] === true);

			/* v0.28.0 deleted the Python knobs together with their Config fields, so
			   this plugin's own settings namespace is no longer served and its form
			   snapshot stays "unavailable". The card must still render the shared
			   peer switch (the peer owns that row); an empty card with no peer row
			   is suppressed instead. */
			if (snap.status !== "ready" && !peerReady) return null;


			function writePeer(next) {
				if (!peer) return;
				setError("");
				peer.set(PEER_FIELD, next).then(
					function () { bumpTick(function (n) { return n + 1; }); },
					function (err) {
						bumpTick(function (n) { return n + 1; });
						setError(t("error") + ": " + (err && err.message ? err.message : String(err)));
					},
				);
			}

			function toggleFold(key) {
				setFolds(function (prev) {
					var next = {};
					for (var k in prev) next[k] = prev[k];
					next[key] = !prev[key];
					return next;
				});
			}

			/* One collapsible section, drawn by hand: the header row stays visible
			   at all times, the body mounts only while open. No external component
			   — the ui-primitives entry this bundle can require does not expose a
			   disclosure (icon lookups return null there), so anything official
			   would silently degrade to a flat pile (the dsh-gitbash-shell v0.38.4
			   lesson). */
			function fold(titleKey) {
				var body = [];
				for (var i = 1; i < arguments.length; i++) body.push(arguments[i]);
				var open = folds[titleKey] === true;
				return E("div", { className: "pc-fold" },
					E("button", {
						type: "button",
						className: "pc-foldHead",
						"aria-expanded": open ? "true" : "false",
						onClick: function () { toggleFold(titleKey); },
					},
						E("span", { className: "pc-foldChevron" + (open ? " pc-foldChevronOpen" : ""), "aria-hidden": "true" }, "▸"),
						E("span", { className: "pc-foldTitle" }, t(titleKey)),
					),
					open ? E("div", { className: "pc-stack" }, body) : null,
				);
			}

			var Chevron = icon("IconChevronDownOutlineRegular");

			var peerOptions = [
				{ id: "on", label: t("peer.on"), value: true },
				{ id: "off", label: t("peer.off"), value: false },
			];

			var pageView = props.view === "page";

			/* The body is one collapsible section, collapsed by default: the
			   shared dedupe mirror under 「Plugin cooperation」 (rendered only while
			   the peer's entry is actually served). v0.28.0 removed the
			   preset-capabilities section together with the Python backend. */
			var bodyContent = E("div", { className: "pc-body" },
				peerReady ? fold("sec.peer",
					E("div", { className: "pc-row" },
						E("span", { className: "pc-rowLabel" }, t("peer.label") + ":"),
						E("div", { className: "pc-seg" },
							peerOptions.map(function (o) {
								return E("button", {
									key: o.id,
									type: "button",
									className: "pc-segBtn" + (peerDedupe === o.value ? " pc-segActive" : ""),
									onClick: function () { writePeer(o.value); },
								}, o.label);
							}),
						),
					),
					E("p", { className: "pc-hint" }, t("peer.hint")),
				) : null,
				error ? E("p", { className: "pc-error" }, error) : null,
			);

			if (pageView) return E("div", { className: "pc-card pc-pageCard" },
				E("div", { className: "pc-header pc-headerFlat" },
					E("span", { className: "pc-headText" },
						E("span", { className: "pc-name" }, t("title")),
					),
				),
				bodyContent,
			);

			return E("li", { className: "pc-card" + (open ? " pc-open" : "") },
				E("button", {
					type: "button",
					className: "pc-header",
					onClick: function () { setOpen(function (v) { return !v; }); },
					"aria-expanded": open ? "true" : "false",
				},
					E("span", { className: "pc-headText" },
						E("span", { className: "pc-name" }, t("title")),
					),
					Chevron
						? E(Chevron, { className: "pc-chevron" + (open ? " pc-chevronOpen" : "") })
						: E("span", { className: "pc-chevron" + (open ? " pc-chevronOpen" : ""), "aria-hidden": "true" }, "▾"),
				),
				open ? bodyContent : null,
			);
		}

		// ── plugin ────────────────────────────────────────────────────────────

		exports.name = "dsh-ptc-cordis-preset/client";

		/**
		 * Required client services: locale, slots and configForms all exist on
		 * dsh >= 0.2.2, so they are hard-injected; the card's settings face is
		 * the row ConfigForm.
		 */
		exports.inject = ["locale", "slots", "configForms"];

		exports.apply = function (ctx) {
			var scope = null;
			var cardsRegistered = false;

			/* The card's translator: the dictionary is resolved per lookup against the
			   CURRENT locale, so a language switch needs no reload. */
			var t = translatorOf(ctx);

			var disposers = [];

			// One ConfigForm per live profile entry; the form key is the row id
			// "ptc-cordis".
			try {
				var forms = ctx.configForms;
				if (forms && typeof forms.get === "function") { scope = forms.get(NS); registerCards(); }
			} catch (error) {
				console.warn(TAG + " configForms acquisition failed:", error && error.message ? error.message : error);
			}

			/** Card registration, deferred until the settings face exists. */
			function registerCards() {
				if (cardsRegistered || !scope) return;
				cardsRegistered = true;
					// Guarded two-stage registration (the 0.10.3 lesson: slots.inject(hole, cb)
					// is slots.inject(hole, callback) whose body RETURNS slots.register).
					try {
						var slots = ctx.slots;
						if (!slots || typeof slots.register !== "function" || typeof slots.inject !== "function") {
							console.warn(TAG + " slots service unavailable; settings card skipped");
						} else {
						var injected = function () {
							// The inject factory's returned members become the
							// component's props: the bound scope, the live translator
							// and the ctx (used to bind the PEER row through
							// configForms) ride here as PLAIN members.
							return { scope: scope, t: t, ctx: ctx };
						};
						// The Plugins page bundle configuration seat, keyed by the
						// PACKAGE name.
						slots.inject("plugins.bundle.config", function () {
							return slots.register({
								name: "plugins.bundle.config",
								key: "dsh-ptc-cordis-preset",
								locale: DICT_NS,
								inject: injected,
							}, function BundleConfigWithBoundary(props) {
								return E(QuietBoundary, null, E(LocaleLive, {
									ctx: ctx,
									t: typeof props.t === "function" ? props.t : t,
									scope: props.scope,
									view: props.view,
								}));
							});
						});
					}
				} catch (error) {
					console.warn(TAG + " settings card registration failed:", error && error.message ? error.message : error);
				}
			}

			ctx.effect(function () {
				disposers.push(ensureStyles());
				try {
					// every shipped dictionary rides one registration; the registry keys
					// locales case-insensitively, so a host-side reader of DICT_NS sees
					// exactly the copy the card does
					var disposeDict = ctx.locale.register(DICT_NS, Object.assign({ zh: zh, en: en }, LOCALES));
					if (typeof disposeDict === "function") disposers.push(disposeDict);
				} catch (error) {
					console.warn(TAG + " dictionary registration failed:", error && error.message ? error.message : error);
				}
				registerCards();

			return function () {
				for (var i = 0; i < disposers.length; i++) {
					try {
						if (typeof disposers[i] === "function") disposers[i]();
					} catch (error) { /* best effort */ }
				}
				disposers = [];
			};
		}, "dsh-ptc-cordis-preset: styles, dictionary, settings card");
		};

		return module.exports;
	},
});
