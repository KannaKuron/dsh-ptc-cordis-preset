/**
 * dsh-ptc-cordis-preset — browser half (hand-written ModuleLoader bundle).
 *
 * One job: the SETTINGS CARD — registers the Plugins-page bundle-config card
 * (plugins.bundle.config, keyed by the package name).
 * The Plugins tab dispatches the intersection of Host-served namespaces and
 * registered cards. The card exposes two knobs, grouped into hand-drawn
 * COLLAPSIBLE sections (header row always visible, body mounted only while
 * open; no official disclosure component — the ui-primitives entry reachable
 * from the restricted require does not expose one):
 *   - 「Preset capabilities」:
 *     · pythonRuntime: run_code's backend — experimental CPython vs the
 *       official Node/TypeScript one. The composition never offers the workflow
 *       tool, matching the official ptc preset.
 *   - 「Plugin cooperation」: the dedupe switch mirrored from
 *     dsh-gitbash-shell's own row (only rendered while the peer is present).
 * The Host half watches the same namespace and re-registers the preset LIVE on
 * flip; this bundle only renders and writes.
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
		/* The dedupe switch lives on dsh-gitbash-shell's OWN profile entry:
		   one state, two cards. Their card renders it from their row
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
			"sec.preset": "预设能力",
			"sec.peer": "插件联动",
			"error": "写入失败",
			"peer.label": "与 dsh-gitbash-shell 去重",
			"peer.on": "去重",
			"peer.off": "保留两个（默认）",
			"peer.hint": "dsh-gitbash-shell 同装时，它还会注册一个「创造模式 · Git Bash」，与本预设（联动后已是 Git Bash 版）指向同一件事。开启去重后它不再注册那一条；默认关闭，保持现状。此开关就是 dsh-gitbash-shell 设置卡上的同一个开关——两处共享同一份状态，任一侧改动另一侧立即同步。仅在已安装 dsh-gitbash-shell 时显示。",
			"python.label": "run_code 后端",
			"python.on": "Python（实验性）",
			"python.off": "Node / TypeScript（默认）",
			"python.hint": "关闭（默认）时 run_code 使用官方 Node/TypeScript 后端，与官方组合逐字节一致；开启后改用 dsh 实验性 CPython 后端，run_code 的语言、SDK 提示词与工具呈现随之切到 Python。要求 POSIX 平台与 CPython ≥ 3.10（Windows 不可用）。需重启 dsh 生效；dsh-gitbash-shell 的卡片读写同一份状态，任一侧改动两侧同步。 仅 0.2.2 代提供该后端；在 0.3.0 及更新宿主上此开关不生效，run_code 始终使用官方 Node/TypeScript 后端。",
		};

		var en = {
			"title": "PTC Creation mode",
			"sec.preset": "Preset capabilities",
			"sec.peer": "Plugin cooperation",
			"error": "Write failed",
			"peer.label": "Deduplicate with dsh-gitbash-shell",
			"peer.on": "Deduplicate",
			"peer.off": "Keep both (default)",
			"peer.hint": "With dsh-gitbash-shell installed it also registers a 「Creation Mode · Git Bash」 entry, which covers the same ground as this preset (a Git Bash build while the cooperation is active). Deduplication stops it registering that entry; the default keeps today's behaviour. This switch IS the one on dsh-gitbash-shell's settings card — both sides share a single state, so a change on either side updates both at once. Shown only while dsh-gitbash-shell is installed.",
			"python.label": "run_code backend",
			"python.on": "Python (experimental)",
			"python.off": "Node / TypeScript (default)",
			"python.hint": "While off (default) run_code uses the official Node/TypeScript backend, byte-identical to the shipped composition; turning it on switches to dsh's experimental CPython backend, which also moves run_code's language, generated SDK prompt and tool presentation to Python. It needs a POSIX platform with CPython ≥ 3.10 (unavailable on Windows). Takes effect after restarting dsh; dsh-gitbash-shell's card reads and writes the same state, so either side updates both. This backend is available only on the 0.2.2 generation; on 0.3.0 and newer hosts this switch has no effect and run_code always uses the official Node/TypeScript backend.",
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
				"sec.preset": "預設能力",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "同 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "兩個都保留（預設）",
				"peer.hint": "同裝 dsh-gitbash-shell 嗰陣，佢仲會註冊一個「創造模式 · Git Bash」，同本 preset（聯動之後已經係 Git Bash 版）指向同一件事。開啟去重之後佢就唔會再註冊嗰一條；預設關閉，維持現狀。呢個開關就係 dsh-gitbash-shell 設定卡上嘅同一個開關——兩處共享同一份狀態，任一邊改動另一邊即刻同步。只會喺已安裝 dsh-gitbash-shell 嘅時候顯示。",
				"python.label": "run_code 後端",
				"python.on": "Python（實驗性）",
				"python.off": "Node / TypeScript（預設）",
				"python.hint": "預設關閉嗰陣 run_code 用官方 Node/TypeScript 後端，同官方組合逐位元組一致；開咗就轉用 dsh 實驗性 CPython 後端，run_code 嘅語言、SDK 提示詞同工具呈現都會跟住轉去 Python。需要 POSIX 平台同 CPython ≥ 3.10（Windows 用唔到）。要重啟 dsh 先生效；dsh-gitbash-shell 嘅卡片讀寫同一份狀態，任一邊改兩邊都會同步。 只有 0.2.2 代提供呢個後端；喺 0.3.0 同更新嘅宿主上面呢個掣唔生效，run_code 一定用官方 Node/TypeScript 後端。",
			},
			/* locale: zh-tw */
			"zh-tw": {
				"title": "PTC 創造模式",
				"sec.preset": "預設能力",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "與 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "保留兩者（預設）",
				"peer.hint": "同時安裝 dsh-gitbash-shell 時，它還會註冊一個「創造模式 · Git Bash」，與本 preset（聯動後已是 Git Bash 版）指向同一件事。開啟去重後它不再註冊該條目；預設關閉，保持現狀。此開關就是 dsh-gitbash-shell 設定卡上的同一個開關——兩處共享同一份狀態，任一側改動另一側立即同步。僅在已安裝 dsh-gitbash-shell 時顯示。",
				"python.label": "run_code 後端",
				"python.on": "Python（實驗性）",
				"python.off": "Node / TypeScript（預設）",
				"python.hint": "關閉（預設）時 run_code 使用官方 Node/TypeScript 後端，與官方組合逐位元組一致；開啟後改用 dsh 實驗性 CPython 後端，run_code 的語言、SDK 提示詞與工具呈現也一併切換為 Python。需要 POSIX 平台與 CPython ≥ 3.10（Windows 不支援）。需重新啟動 dsh 才生效；dsh-gitbash-shell 的卡片讀寫同一份狀態，任一側變更兩側同步。 僅 0.2.2 代提供此後端；在 0.3.0 及更新宿主上此開關不會生效，run_code 一律使用官方 Node/TypeScript 後端。",
			},
			/* locale: zh-mo */
			"zh-mo": {
				"title": "PTC 創造模式",
				"sec.preset": "預設能力",
				"sec.peer": "外掛聯動",
				"error": "寫入失敗",
				"peer.label": "同 dsh-gitbash-shell 去重",
				"peer.on": "去重",
				"peer.off": "兩個都保留（預設）",
				"peer.hint": "同裝 dsh-gitbash-shell 嗰陣，佢仲會註冊一個「創造模式 · Git Bash」，同本 preset（聯動之後已經係 Git Bash 版）指向同一件事。開啟去重之後佢就唔會再註冊嗰一條；預設關閉，維持現狀。呢個開關就係 dsh-gitbash-shell 設定卡上嘅同一個開關——兩處共享同一份狀態，任一邊改動另一邊即刻同步。只會喺已安裝 dsh-gitbash-shell 嘅時候顯示。",
				"python.label": "run_code 後端",
				"python.on": "Python（實驗性）",
				"python.off": "Node / TypeScript（預設）",
				"python.hint": "預設關閉時 run_code 使用官方 Node/TypeScript 後端，與官方組合逐位元組一致；開啟後改用 dsh 實驗性 CPython 後端，run_code 的語言、SDK 提示詞與工具呈現亦會切換為 Python。需要 POSIX 平台與 CPython ≥ 3.10（Windows 不可用）。需重新啟動 dsh 方生效；dsh-gitbash-shell 的卡片讀寫同一份狀態，任一側變更兩側即時同步。 僅 0.2.2 代提供此後端；在 0.3.0 及更新宿主上此開關不生效，run_code 始終使用官方 Node/TypeScript 後端。",
			},
			/* locale: ja */
			ja: {
				"title": "PTC 作成モード",
				"sec.preset": "プリセット機能",
				"sec.peer": "プラグイン連携",
				"error": "書き込みに失敗しました",
				"peer.label": "dsh-gitbash-shell と重複を解消",
				"peer.on": "重複を解消",
				"peer.off": "両方を残す（既定）",
				"peer.hint": "dsh-gitbash-shell を併用していると、同プラグインは「作成モード · Git Bash」も登録します。これは本プリセット（連動後は Git Bash 版）と同じものを指します。重複を解消すると、その項目は登録されなくなります。既定では無効のまま、現状の挙動を維持します。このスイッチは dsh-gitbash-shell の設定カードにあるものと同一で、両者は一つの状態を共有するため、どちらかで変更すればもう一方にも即座に反映されます。dsh-gitbash-shell がインストールされているときだけ表示されます。",
				"python.label": "run_code バックエンド",
				"python.on": "Python（実験的）",
				"python.off": "Node / TypeScript（既定）",
				"python.hint": "既定のオフでは run_code は公式の Node/TypeScript バックエンドを使い、公式の構成とバイト単位で一致します。オンにすると dsh の実験的 CPython バックエンドに切り替わり、run_code の言語・生成される SDK プロンプト・ツール表示も Python に変わります。POSIX 環境と CPython ≥ 3.10 が必要で（Windows では利用不可）。反映には dsh の再起動が必要です。dsh-gitbash-shell のカードは同じ状態を読み書きするため、どちらで変更しても両方に反映されます。 このバックエンドを提供するのは 0.2.2 世代のみです。0.3.0 以降のホストではこのスイッチは効果がなく、run_code は常に公式の Node/TypeScript バックエンドを使います。",
			},
			/* locale: ko */
			ko: {
				"title": "PTC 크리에이션 모드",
				"sec.preset": "프리셋 기능",
				"sec.peer": "플러그인 연동",
				"error": "쓰기 실패",
				"peer.label": "dsh-gitbash-shell과 중복 제거",
				"peer.on": "중복 제거",
				"peer.off": "둘 다 유지(기본값)",
				"peer.hint": "dsh-gitbash-shell을 함께 설치하면 그 플러그인은 '크리에이션 모드 · Git Bash' 항목도 등록합니다. 이는 이 preset(연동 후에는 Git Bash 버전)과 같은 대상을 가리킵니다. 중복 제거를 켜면 그 항목을 더 이상 등록하지 않습니다. 기본값은 꺼짐이며 현재 동작을 그대로 유지합니다. 이 스위치는 dsh-gitbash-shell 설정 카드에 있는 것과 동일한 스위치로, 양쪽이 하나의 상태를 공유하므로 어느 쪽에서 바꾸든 다른 쪽에 즉시 반영됩니다. dsh-gitbash-shell이 설치되어 있을 때만 표시됩니다.",
				"python.label": "run_code 백엔드",
				"python.on": "Python(실험적)",
				"python.off": "Node / TypeScript(기본값)",
				"python.hint": "기본값인 꺼짐 상태에서 run_code는 공식 Node/TypeScript 백엔드를 사용하며 공식 구성과 바이트 단위로 동일합니다. 켜면 dsh의 실험적 CPython 백엔드로 바뀌고 run_code의 언어, 생성되는 SDK 프롬프트, 도구 표시도 Python으로 전환됩니다. POSIX 플랫폼과 CPython ≥ 3.10이 필요하며(Windows에서는 사용 불가). dsh를 재시작해야 적용됩니다. dsh-gitbash-shell의 카드는 같은 상태를 읽고 쓰므로 어느 쪽에서 바꾸든 양쪽에 반영됩니다. 이 백엔드는 0.2.2 세대에서만 제공됩니다. 0.3.0 이상 호스트에서는 이 스위치가 적용되지 않으며 run_code는 항상 공식 Node/TypeScript 백엔드를 사용합니다.",
			},
			/* locale: de */
			de: {
				"title": "PTC-Kreativmodus",
				"sec.preset": "Preset-Funktionen",
				"sec.peer": "Plugin-Kooperation",
				"error": "Schreiben fehlgeschlagen",
				"peer.label": "Mit dsh-gitbash-shell deduplizieren",
				"peer.on": "Deduplizieren",
				"peer.off": "Beide behalten (Standard)",
				"peer.hint": "Ist dsh-gitbash-shell ebenfalls installiert, registriert es zusätzlich einen Eintrag „Kreativmodus · Git Bash“, der dasselbe abdeckt wie dieses Preset (in der Zusammenarbeit die Git-Bash-Fassung). Die Deduplizierung verhindert, dass dieser Eintrag registriert wird; standardmäßig ist sie aus, das heutige Verhalten bleibt also erhalten. Dieser Schalter ist derselbe wie auf der Einstellungskarte von dsh-gitbash-shell – beide Seiten teilen einen Zustand, eine Änderung auf einer Seite wirkt sofort auf der anderen. Er wird nur angezeigt, solange dsh-gitbash-shell installiert ist.",
				"python.label": "run_code-Backend",
				"python.on": "Python (experimentell)",
				"python.off": "Node / TypeScript (Standard)",
				"python.hint": "Im ausgeschalteten Standardzustand nutzt run_code das offizielle Node/TypeScript-Backend und entspricht byteweise der offiziellen Zusammensetzung; eingeschaltet wechselt es auf das experimentelle CPython-Backend von dsh, womit auch Sprache, generierter SDK-Prompt und Werkzeugdarstellung von run_code auf Python umstellen. Erforderlich sind eine POSIX-Plattform und CPython ≥ 3.10 (unter Windows nicht verfügbar). Wirksam nach einem Neustart von dsh; die Karte von dsh-gitbash-shell liest und schreibt denselben Zustand, eine Änderung auf einer Seite wirkt auf beide. Dieses Backend gibt es nur in der 0.2.2-Generation; unter 0.3.0 und neueren Hosts hat dieser Schalter keine Wirkung, run_code nutzt dort immer das offizielle Node/TypeScript-Backend.",
			},
			/* locale: fr */
			fr: {
				"title": "Mode Création PTC",
				"sec.preset": "Fonctions du préréglage",
				"sec.peer": "Coopération entre plugins",
				"error": "Échec de l'écriture",
				"peer.label": "Dédoublonner avec dsh-gitbash-shell",
				"peer.on": "Dédoublonner",
				"peer.off": "Garder les deux (par défaut)",
				"peer.hint": "Lorsque dsh-gitbash-shell est installé, il enregistre aussi une entrée « mode Création · Git Bash », qui recouvre la même chose que ce preset (une version Git Bash une fois la coopération active). Le dédoublonnage l'empêche d'enregistrer cette entrée ; par défaut il est désactivé et le comportement actuel est conservé. Ce réglage est exactement le même que celui de la carte de réglages de dsh-gitbash-shell — les deux côtés partagent un seul état, donc une modification d'un côté se répercute immédiatement sur l'autre. Affiché uniquement lorsque dsh-gitbash-shell est installé.",
				"python.label": "backend run_code",
				"python.on": "Python (expérimental)",
				"python.off": "Node / TypeScript (par défaut)",
				"python.hint": "Désactivé (par défaut), run_code utilise le backend officiel Node/TypeScript, identique octet pour octet à la composition officielle ; activé, il passe au backend CPython expérimental de dsh, ce qui bascule aussi la langue, l'invite SDK générée et la présentation des outils de run_code vers Python. Il faut une plateforme POSIX et CPython ≥ 3.10 (indisponible sous Windows). Prend effet après un redémarrage de dsh ; la carte de dsh-gitbash-shell lit et écrit le même état, toute modification d'un côté s'applique aux deux. Ce backend n'est disponible que dans la génération 0.2.2 ; sur les hôtes 0.3.0 et plus récents, ce commutateur n'a aucun effet et run_code utilise toujours le backend officiel Node/TypeScript.",
			},
			/* locale: ru */
			ru: {
				"title": "Режим создания PTC",
				"sec.preset": "Возможности пресета",
				"sec.peer": "Взаимодействие плагинов",
				"error": "Не удалось записать",
				"peer.label": "Убрать дублирование с dsh-gitbash-shell",
				"peer.on": "Убрать дублирование",
				"peer.off": "Оставить оба (по умолчанию)",
				"peer.hint": "Если установлен dsh-gitbash-shell, он дополнительно регистрирует пункт «режим создания · Git Bash», который указывает на то же самое, что и этот preset (при активной связке — сборка на Git Bash). Устранение дублирования не даёт ему регистрировать этот пункт; по умолчанию оно выключено, и текущее поведение сохраняется. Этот переключатель — тот же самый, что и на карточке настроек dsh-gitbash-shell: обе стороны используют одно состояние, поэтому изменение с любой стороны сразу отражается на другой. Показывается только при установленном dsh-gitbash-shell.",
				"python.label": "бэкенд run_code",
				"python.on": "Python (экспериментальный)",
				"python.off": "Node / TypeScript (по умолчанию)",
				"python.hint": "В выключенном состоянии (по умолчанию) run_code использует официальный бэкенд Node/TypeScript и побайтно совпадает с официальной композицией; при включении выбирается экспериментальный бэкенд CPython от dsh, и язык, генерируемая подсказка SDK и представление инструментов run_code тоже переходят на Python. Требуются платформа POSIX и CPython ≥ 3.10 (в Windows недоступно). Вступает в силу после перезапуска dsh; карточка dsh-gitbash-shell читает и записывает то же состояние, изменение с любой стороны применяется к обеим. Этот бэкенд доступен только в поколении 0.2.2; на хостах 0.3.0 и новее этот переключатель не действует, и run_code всегда использует официальный бэкенд Node/TypeScript.",
			},
			/* locale: pt */
			pt: {
				"title": "Modo Criação PTC",
				"sec.preset": "Recursos do predefinido",
				"sec.peer": "Cooperação entre plugins",
				"error": "Falha ao gravar",
				"peer.label": "Deduplicar com dsh-gitbash-shell",
				"peer.on": "Deduplicar",
				"peer.off": "Manter ambos (padrão)",
				"peer.hint": "Com o dsh-gitbash-shell instalado, ele também registra uma entrada «modo Criação · Git Bash», que cobre o mesmo terreno deste preset (uma versão Git Bash quando a cooperação está ativa). A deduplicação impede que ele registre essa entrada; por padrão ela fica desligada e o comportamento atual é mantido. Este interruptor é o mesmo da tela de configurações do dsh-gitbash-shell — os dois lados compartilham um único estado, então uma mudança em qualquer lado atualiza o outro na hora. Só aparece quando o dsh-gitbash-shell está instalado.",
				"python.label": "backend do run_code",
				"python.on": "Python (experimental)",
				"python.off": "Node / TypeScript (padrão)",
				"python.hint": "Desligado (padrão), o run_code usa o backend oficial Node/TypeScript, idêntico byte a byte à composição oficial; ligado, passa para o backend CPython experimental do dsh, o que também muda a linguagem, o prompt de SDK gerado e a apresentação de ferramentas do run_code para Python. Exige plataforma POSIX e CPython ≥ 3.10 (indisponível no Windows). Passa a valer após reiniciar o dsh; o cartão do dsh-gitbash-shell lê e grava o mesmo estado, alterações de qualquer lado aplicam-se aos dois. Este backend está disponível somente na geração 0.2.2; em hosts 0.3.0 e mais recentes, esta chave não tem efeito e o run_code sempre usa o backend oficial Node/TypeScript.",
			},
			/* locale: it */
			it: {
				"title": "Modalità Creazione PTC",
				"sec.preset": "Funzioni del preset",
				"sec.peer": "Collaborazione tra plugin",
				"error": "Scrittura non riuscita",
				"peer.label": "Deduplica con dsh-gitbash-shell",
				"peer.on": "Deduplica",
				"peer.off": "Mantieni entrambi (predefinito)",
				"peer.hint": "Con dsh-gitbash-shell installato, anche quest'ultimo registra una voce «modalità Creazione · Git Bash», che copre lo stesso terreno di questo preset (una versione Git Bash quando la cooperazione è attiva). La deduplicazione gli impedisce di registrare quella voce; per impostazione predefinita è disattivata e il comportamento attuale resta invariato. Questo interruttore è lo stesso presente nella scheda delle impostazioni di dsh-gitbash-shell: i due lati condividono un unico stato, quindi una modifica su un lato si riflette subito sull'altro. Viene mostrato solo se dsh-gitbash-shell è installato.",
				"python.label": "backend run_code",
				"python.on": "Python (sperimentale)",
				"python.off": "Node / TypeScript (predefinito)",
				"python.hint": "Spento (predefinito), run_code usa il backend ufficiale Node/TypeScript, identico byte per byte alla composizione ufficiale; acceso passa al backend CPython sperimentale di dsh, che sposta in Python anche linguaggio, prompt SDK generato e presentazione degli strumenti di run_code. Richiede piattaforma POSIX e CPython ≥ 3.10 (non disponibile su Windows). Ha effetto dopo il riavvio di dsh; la scheda di dsh-gitbash-shell legge e scrive lo stesso stato, una modifica su un lato vale per entrambi. Questo backend è disponibile solo nella generazione 0.2.2; su host 0.3.0 e successivi questo interruttore non ha effetto e run_code usa sempre il backend ufficiale Node/TypeScript.",
			},
			/* locale: nl */
			nl: {
				"title": "PTC-creatiemodus",
				"sec.preset": "Preset-mogelijkheden",
				"sec.peer": "Plugin-samenwerking",
				"error": "Schrijven mislukt",
				"peer.label": "Dedupliceren met dsh-gitbash-shell",
				"peer.on": "Dedupliceren",
				"peer.off": "Beide behouden (standaard)",
				"peer.hint": "Als dsh-gitbash-shell ook is geïnstalleerd, registreert die ook een item 'creatiemodus · Git Bash', dat hetzelfde dekt als deze preset (na de samenwerking een Git Bash-variant). Deduplicatie voorkomt dat dat item wordt geregistreerd; standaard staat dit uit en blijft het huidige gedrag behouden. Deze schakelaar is dezelfde als op de instellingenkaart van dsh-gitbash-shell — beide kanten delen één status, dus een wijziging aan één kant werkt direct door aan de andere. Alleen zichtbaar zolang dsh-gitbash-shell is geïnstalleerd.",
				"python.label": "run_code-backend",
				"python.on": "Python (experimenteel)",
				"python.off": "Node / TypeScript (standaard)",
				"python.hint": "Uit (standaard) gebruikt run_code de officiële Node/TypeScript-backend, byte voor byte gelijk aan de officiële samenstelling; aan schakelt over op de experimentele CPython-backend van dsh, waardoor ook de taal, de gegenereerde SDK-prompt en de weergave van de hulpmiddelen van run_code naar Python gaan. Vereist een POSIX-platform en CPython ≥ 3.10 (niet beschikbaar op Windows). Geldt na het herstarten van dsh; de kaart van dsh-gitbash-shell leest en schrijft dezelfde status, een wijziging aan één kant geldt voor beide. Deze backend is alleen beschikbaar in de 0.2.2-generatie; op 0.3.0 en nieuwere hosts heeft deze schakelaar geen effect en gebruikt run_code altijd de officiële Node/TypeScript-backend.",
			},
			/* locale: pl */
			pl: {
				"title": "Tryb tworzenia PTC",
				"sec.preset": "Możliwości presetu",
				"sec.peer": "Współpraca wtyczek",
				"error": "Zapis nie powiódł się",
				"peer.label": "Deduplikacja z dsh-gitbash-shell",
				"peer.on": "Deduplikuj",
				"peer.off": "Zachowaj oba (domyślnie)",
				"peer.hint": "Gdy dsh-gitbash-shell jest również zainstalowany, rejestruje on dodatkowo pozycję „tryb tworzenia · Git Bash”, która pokrywa się z tym presetem (po włączeniu współpracy w wersji Git Bash). Deduplikacja powstrzymuje go przed rejestrowaniem tej pozycji; domyślnie jest wyłączona i zachowuje obecne zachowanie. Ten przełącznik to ten sam przełącznik co na karcie ustawień dsh-gitbash-shell — obie strony współdzielą jeden stan, więc zmiana po jednej stronie natychmiast aktualizuje drugą. Widoczny tylko wtedy, gdy dsh-gitbash-shell jest zainstalowany.",
				"python.label": "backend run_code",
				"python.on": "Python (eksperymentalny)",
				"python.off": "Node / TypeScript (domyślnie)",
				"python.hint": "Wyłączone (domyślnie) oznacza, że run_code korzysta z oficjalnego backendu Node/TypeScript, zgodnego bajt w bajt z oficjalną kompozycją; włączenie przełącza na eksperymentalny backend CPython z dsh, co przenosi też język, generowany prompt SDK i prezentację narzędzi run_code na Pythona. Wymaga platformy POSIX i CPython ≥ 3.10 (niedostępne w Windows). Działa po ponownym uruchomieniu dsh; karta dsh-gitbash-shell czyta i zapisuje ten sam stan, zmiana po dowolnej stronie obowiązuje obie. Ten backend jest dostępny tylko w generacji 0.2.2; na hostach 0.3.0 i nowszych ten przełącznik nie działa, a run_code zawsze korzysta z oficjalnego backendu Node/TypeScript.",
			},
			/* locale: sv */
			sv: {
				"title": "PTC-skaparläge",
				"sec.preset": "Preset-funktioner",
				"sec.peer": "Samarbete mellan tillägg",
				"error": "Skrivning misslyckades",
				"peer.label": "Deduplicera mot dsh-gitbash-shell",
				"peer.on": "Deduplicera",
				"peer.off": "Behåll båda (standard)",
				"peer.hint": "Om dsh-gitbash-shell också är installerat registrerar det dessutom en post ”skaparläget · Git Bash”, som täcker samma sak som den här preseten (en Git Bash-variant när samverkan är aktiv). Dedupliceringen hindrar det från att registrera den posten; som standard är den av och dagens beteende behålls. Den här växeln är samma växel som på dsh-gitbash-shells inställningskort — båda sidor delar ett enda tillstånd, så en ändring på ena sidan slår igenom direkt på den andra. Visas bara när dsh-gitbash-shell är installerat.",
				"python.label": "run_code-backend",
				"python.on": "Python (experimentell)",
				"python.off": "Node / TypeScript (standard)",
				"python.hint": "Avstängt (standard) använder run_code den officiella Node/TypeScript-backenden, byte för byte identisk med den officiella kompositionen; på slår den om till dsh:s experimentella CPython-backend, vilket även flyttar run_codes språk, genererade SDK-prompt och verktygspresentation till Python. Kräver POSIX-plattform och CPython ≥ 3.10 (ej tillgängligt i Windows). Gäller efter omstart av dsh; dsh-gitbash-shells kort läser och skriver samma tillstånd, en ändring på ena sidan gäller båda. Den här backenden finns bara i generation 0.2.2; på 0.3.0 och nyare värdar har den här reglaget ingen effekt och run_code använder alltid den officiella Node/TypeScript-backenden.",
			},
			/* locale: tr */
			tr: {
				"title": "PTC Oluşturma modu",
				"sec.preset": "Preset yetenekleri",
				"sec.peer": "Eklenti işbirliği",
				"error": "Yazma başarısız",
				"peer.label": "dsh-gitbash-shell ile yinelenenleri kaldırma",
				"peer.on": "Yinelenenleri kaldır",
				"peer.off": "İkisini de koru (varsayılan)",
				"peer.hint": "dsh-gitbash-shell de kuruluysa «Oluşturma modu · Git Bash» adlı bir kayıt daha ekler; bu kayıt bu preset ile aynı şeyi kapsar (işbirliği etkinken Git Bash sürümü). Yinelenenleri kaldırma, o kaydı eklemesini engeller; varsayılan olarak kapalıdır ve mevcut davranış korunur. Bu anahtar, dsh-gitbash-shell ayar kartındaki anahtarın aynısıdır — iki taraf tek bir durumu paylaşır, dolayısıyla bir taraftaki değişiklik diğerine anında yansır. Yalnızca dsh-gitbash-shell kurulu olduğunda gösterilir.",
				"python.label": "run_code arka ucu",
				"python.on": "Python (deneysel)",
				"python.off": "Node / TypeScript (varsayılan)",
				"python.hint": "Kapalıyken (varsayılan) run_code resmî Node/TypeScript arka ucunu kullanır ve resmî bileşimle bayt bayt aynıdır; açıldığında dsh'nin deneysel CPython arka ucuna geçer ve run_code'un dili, üretilen SDK istemi ve araç sunumu da Python'a döner. POSIX platformu ve CPython ≥ 3.10 gerektirir (Windows'ta kullanılamaz). dsh yeniden başlatıldıktan sonra geçerli olur; dsh-gitbash-shell kartı aynı durumu okur ve yazar, bir taraftaki değişiklik ikisine de uygulanır. Bu arka uç yalnızca 0.2.2 neslinde bulunur; 0.3.0 ve daha yeni ana makinelerde bu anahtar etkisizdir ve run_code her zaman resmî Node/TypeScript arka ucunu kullanır.",
			},
			/* locale: id */
			id: {
				"title": "Mode Kreasi PTC",
				"sec.preset": "Kemampuan preset",
				"sec.peer": "Kolaborasi plugin",
				"error": "Gagal menulis",
				"peer.label": "Hilangkan duplikasi dengan dsh-gitbash-shell",
				"peer.on": "Hilangkan duplikasi",
				"peer.off": "Pertahankan keduanya (bawaan)",
				"peer.hint": "Jika dsh-gitbash-shell juga terpasang, plugin itu turut mendaftarkan entri «mode Kreasi · Git Bash» yang mencakup hal yang sama dengan preset ini (versi Git Bash saat kerja sama aktif). Menghilangkan duplikasi membuatnya tidak lagi mendaftarkan entri tersebut; secara bawaan opsi ini nonaktif dan perilaku saat ini dipertahankan. Tombol ini adalah tombol yang sama dengan yang ada di kartu pengaturan dsh-gitbash-shell — kedua sisi berbagi satu status, sehingga perubahan di salah satu sisi langsung tersinkron ke sisi lain. Hanya ditampilkan saat dsh-gitbash-shell terpasang.",
				"python.label": "backend run_code",
				"python.on": "Python (eksperimental)",
				"python.off": "Node / TypeScript (bawaan)",
				"python.hint": "Saat mati (bawaan), run_code memakai backend Node/TypeScript resmi, identik byte demi byte dengan komposisi resmi; saat dinyalakan, beralih ke backend CPython eksperimental dsh, yang juga memindahkan bahasa, prompt SDK yang dihasilkan, dan penyajian alat run_code ke Python. Memerlukan platform POSIX dan CPython ≥ 3.10 (tidak tersedia di Windows). Berlaku setelah dsh dimulai ulang; kartu dsh-gitbash-shell membaca dan menulis status yang sama, perubahan di satu sisi berlaku untuk keduanya. Backend ini hanya tersedia pada generasi 0.2.2; di host 0.3.0 dan yang lebih baru, sakelar ini tidak berpengaruh dan run_code selalu memakai backend Node/TypeScript resmi.",
			},
			/* locale: vi */
			vi: {
				"title": "Chế độ Sáng tạo PTC",
				"sec.preset": "Khả năng của preset",
				"sec.peer": "Liên kết giữa plugin",
				"error": "Ghi thất bại",
				"peer.label": "Loại bỏ trùng lặp với dsh-gitbash-shell",
				"peer.on": "Loại bỏ trùng lặp",
				"peer.off": "Giữ cả hai (mặc định)",
				"peer.hint": "Khi cài kèm dsh-gitbash-shell, plugin này còn đăng ký thêm một mục «chế độ Sáng tạo · Git Bash», vốn bao trùm cùng nội dung với preset này (bản Git Bash khi đã bật phối hợp). Bật loại bỏ trùng lặp thì nó không đăng ký mục đó nữa; mặc định là tắt, giữ nguyên hành vi hiện tại. Công tắc này chính là công tắc trên thẻ cài đặt của dsh-gitbash-shell — hai bên dùng chung một trạng thái, nên thay đổi ở bên nào cũng đồng bộ ngay sang bên kia. Chỉ hiển thị khi đã cài dsh-gitbash-shell.",
				"python.label": "backend run_code",
				"python.on": "Python (thử nghiệm)",
				"python.off": "Node / TypeScript (mặc định)",
				"python.hint": "Khi tắt (mặc định), run_code dùng backend Node/TypeScript chính thức, giống từng byte với tổ hợp chính thức; khi bật, nó chuyển sang backend CPython thử nghiệm của dsh, đồng thời đưa ngôn ngữ, lời nhắc SDK được tạo và cách trình bày công cụ của run_code sang Python. Cần nền tảng POSIX và CPython ≥ 3.10 (không khả dụng trên Windows). Có hiệu lực sau khi khởi động lại dsh; thẻ của dsh-gitbash-shell đọc và ghi cùng một trạng thái, thay đổi ở một bên áp dụng cho cả hai. Backend này chỉ có ở thế hệ 0.2.2; trên các host 0.3.0 và mới hơn, công tắc này không có hiệu lực và run_code luôn dùng backend Node/TypeScript chính thức.",
			},
			/* locale: ar */
			ar: {
				"title": "وضع الإنشاء PTC",
				"sec.preset": "قدرات الإعداد المسبق",
				"sec.peer": "التعاون بين الإضافات",
				"error": "فشل الكتابة",
				"peer.label": "إزالة التكرار مع dsh-gitbash-shell",
				"peer.on": "إزالة التكرار",
				"peer.off": "الإبقاء على الاثنين (افتراضي)",
				"peer.hint": "عند تثبيت dsh-gitbash-shell معه، يسجّل هذا الأخير أيضًا مدخلًا «وضع الإنشاء · Git Bash» يغطي الشيء نفسه الذي يغطيه هذا الإعداد المسبق (نسخة Git Bash عند تفعيل التعاون). تفعيل إزالة التكرار يمنعه من تسجيل ذلك المدخل؛ وهو معطّل افتراضيًا للحفاظ على السلوك الحالي. هذا المفتاح هو نفسه الموجود في بطاقة إعدادات dsh-gitbash-shell — الجانبان يتشاركان الحالة نفسها، فأي تغيير في أحدهما ينعكس فورًا على الآخر. لا يظهر إلا عند تثبيت dsh-gitbash-shell.",
				"python.label": "خلفية run_code",
				"python.on": "Python (تجريبي)",
				"python.off": "Node / TypeScript (افتراضي)",
				"python.hint": "عند الإيقاف (الافتراضي) يستخدم run_code خلفية Node/TypeScript الرسمية، مطابقة بايت ببايت للتكوين الرسمي؛ وعند التشغيل ينتقل إلى خلفية CPython التجريبية من dsh، ما ينقل أيضًا لغة run_code ومطالبة SDK المولّدة وعرض الأدوات إلى Python. يتطلب منصة POSIX وCPython ≥ 3.10 (غير متاح على Windows). يسري بعد إعادة تشغيل dsh؛ بطاقة dsh-gitbash-shell تقرأ وتكتب الحالة نفسها، فأي تغيير من أي جانب يسري على الجانبين. تتوفر هذه الخلفية في الجيل 0.2.2 فقط؛ وعلى المضيفات 0.3.0 والأحدث لا يؤثر هذا المفتاح ويستخدم run_code دائمًا خلفية Node/TypeScript الرسمية.",
			},
			/* locale: hi */
			hi: {
				"title": "PTC क्रिएशन मोड",
				"sec.preset": "प्रीसेट क्षमताएँ",
				"sec.peer": "प्लगइन सहयोग",
				"error": "लिखना विफल रहा",
				"peer.label": "dsh-gitbash-shell के साथ डुप्लीकेट हटाएँ",
				"peer.on": "डुप्लीकेट हटाएँ",
				"peer.off": "दोनों रखें (डिफ़ॉल्ट)",
				"peer.hint": "dsh-gitbash-shell भी इंस्टॉल होने पर वह एक और प्रविष्टि «क्रिएशन मोड · Git Bash» रजिस्टर करता है, जो इस preset के समान ही चीज़ को कवर करती है (सहयोग सक्रिय होने पर Git Bash संस्करण)। डुप्लीकेट हटाने पर वह यह प्रविष्टि रजिस्टर नहीं करता; डिफ़ॉल्ट रूप से यह बंद रहता है और मौजूदा व्यवहार बना रहता है। यह स्विच dsh-gitbash-shell के सेटिंग कार्ड वाला ही स्विच है — दोनों तरफ़ एक ही स्थिति साझा होती है, इसलिए किसी एक तरफ़ बदलाव दूसरी तरफ़ तुरंत दिखता है। यह केवल तभी दिखता है जब dsh-gitbash-shell इंस्टॉल हो।",
				"python.label": "run_code बैकएंड",
				"python.on": "Python (प्रयोगात्मक)",
				"python.off": "Node / TypeScript (डिफ़ॉल्ट)",
				"python.hint": "बंद (डिफ़ॉल्ट) रहने पर run_code आधिकारिक Node/TypeScript बैकएंड इस्तेमाल करता है, जो आधिकारिक संरचना से बाइट-दर-बाइट मेल खाता है; चालू करने पर यह dsh के प्रयोगात्मक CPython बैकएंड पर चला जाता है, जिससे run_code की भाषा, बनाया गया SDK प्रॉम्प्ट और टूल प्रस्तुति भी Python पर चली जाती है। इसके लिए POSIX प्लेटफ़ॉर्म और CPython ≥ 3.10 चाहिए (Windows पर उपलब्ध नहीं)। dsh को फिर से शुरू करने पर लागू होता है; dsh-gitbash-shell का कार्ड वही स्थिति पढ़ता और लिखता है, किसी भी ओर का बदलाव दोनों पर लागू होता है। यह बैकएंड केवल 0.2.2 पीढ़ी में उपलब्ध है; 0.3.0 और नए होस्ट पर यह स्विच प्रभावी नहीं होता और run_code हमेशा आधिकारिक Node/TypeScript बैकएंड का उपयोग करता है।",
			},
			/* locale: th */
			th: {
				"title": "โหมดสร้างสรรค์ PTC",
				"sec.preset": "ความสามารถของพรีเซ็ต",
				"sec.peer": "ความร่วมมือระหว่างปลั๊กอิน",
				"error": "เขียนไม่สำเร็จ",
				"peer.label": "ตัดรายการซ้ำกับ dsh-gitbash-shell",
				"peer.on": "ตัดรายการซ้ำ",
				"peer.off": "เก็บทั้งสองไว้ (ค่าเริ่มต้น)",
				"peer.hint": "เมื่อติดตั้ง dsh-gitbash-shell ไว้ด้วย ปลั๊กอินนั้นจะลงทะเบียนรายการ 'โหมดสร้างสรรค์ · Git Bash' เพิ่มอีกหนึ่งรายการ ซึ่งครอบคลุมสิ่งเดียวกันกับ preset นี้ (เวอร์ชัน Git Bash เมื่อเปิดการทำงานร่วมกัน) การตัดรายการซ้ำจะทำให้ไม่ลงทะเบียนรายการนั้น ส่วนค่าเริ่มต้นคือปิดไว้และคงพฤติกรรมเดิมไว้ สวิตช์นี้เป็นสวิตช์เดียวกันกับที่อยู่บนการ์ดตั้งค่าของ dsh-gitbash-shell — ทั้งสองฝั่งใช้สถานะร่วมกัน ดังนั้นการเปลี่ยนที่ฝั่งใดฝั่งหนึ่งจะซิงก์ไปอีกฝั่งทันที จะแสดงเฉพาะเมื่อติดตั้ง dsh-gitbash-shell แล้วเท่านั้น",
				"python.label": "แบ็กเอนด์ run_code",
				"python.on": "Python (ทดลอง)",
				"python.off": "Node / TypeScript (ค่าเริ่มต้น)",
				"python.hint": "เมื่อปิด (ค่าเริ่มต้น) run_code จะใช้แบ็กเอนด์ Node/TypeScript อย่างเป็นทางการ ซึ่งเหมือนกับการประกอบทางการทุกไบต์ เมื่อเปิดจะเปลี่ยนไปใช้แบ็กเอนด์ CPython ทดลองของ dsh ซึ่งย้ายภาษา พรอมป์ต์ SDK ที่สร้างขึ้น และการนำเสนอเครื่องมือของ run_code ไปเป็น Python ด้วย ต้องใช้แพลตฟอร์ม POSIX และ CPython ≥ 3.10 (ใช้ไม่ได้บน Windows) มีผลหลังรีสตาร์ต dsh การ์ดของ dsh-gitbash-shell อ่านและเขียนสถานะเดียวกัน การเปลี่ยนฝั่งใดมีผลทั้งสองฝั่ง แบ็กเอนด์นี้มีเฉพาะในรุ่น 0.2.2 เท่านั้น บนโฮสต์ 0.3.0 และใหม่กว่า สวิตช์นี้ไม่มีผล และ run_code จะใช้แบ็กเอนด์ Node/TypeScript อย่างเป็นทางการเสมอ",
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

			return E(SettingsCard, { t: props.t, scope: props.scope, ctx: props.ctx });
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

			/* The dedupe switch is dsh-gitbash-shell's OWN row setting: this card
			   binds THAT entry through configForms and renders it here, so the two
			   cards share one state instead of mirroring two copies (their card
			   writes the same field, the shared mirror pushes it back through
			   subscribe). Absent — and therefore not drawn — when configForms is
			   unavailable, while the peer is not installed, or before the peer's
			   row reaches the mirror. */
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

			/* The foldable sections are HAND-DRAWN: the official disclosure
			   component is not reachable through this bundle's restricted
			   ui-primitives require (the icon lookup there comes back null), and
			   an official substitute would silently degrade to a flat title pile.
			   Fold state is one plain object; every section starts collapsed. */
			var foldsState = useState({});
			var folds = foldsState[0];
			var setFolds = foldsState[1];

			var snap = { status: "unavailable" };
			try {
				if (scope && typeof scope.getSnapshot === "function") snap = scope.getSnapshot();
			} catch (error_) { /* keep unavailable */ }

			if (snap.status !== "ready") return null;

			/* The experimental Python backend switch. The value lives on
			   THIS row's Config; the host half mirrors it into the boot snapshot the
			   bundle patch reads, so flipping it decides which PTC provider row dsh
			   mounts on the NEXT start. The peer card (dsh-gitbash-shell) reads and
			   writes the very same field, which is why one change moves both. */
			var pythonRuntime = !!(snap.value && snap.value.pythonRuntime === true);

			/* Peer row: rendered only while the peer's entry is actually served. */
			var peerSnap = { status: "unavailable" };
			try {
				if (peer && typeof peer.getSnapshot === "function") peerSnap = peer.getSnapshot();
			} catch (error_) { /* keep unavailable */ }
			var peerReady = peerSnap.status === "ready";
			var peerDedupe = !!(peerReady && peerSnap.value && peerSnap.value[PEER_FIELD] === true);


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

			function writePython(next) {
				setError("");
				scope.set("pythonRuntime", next).then(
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
			   disclosure (icon lookups return null there), so an official
			   substitute would silently degrade to a flat pile. */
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

			var Chevron = icon("IconChevronDownOutline14");

			var peerOptions = [
				{ id: "on", label: t("peer.on"), value: true },
				{ id: "off", label: t("peer.off"), value: false },
			];

			var pythonOptions = [
				{ id: "on", label: t("python.on"), value: true },
				{ id: "off", label: t("python.off"), value: false },
			];

			var pageView = props.view === "page";

			/* The body is two collapsible sections, both collapsed by default:
			   everything living on THIS row's Config under 「Preset capabilities」,
			   and the shared dedupe mirror under 「Plugin cooperation」 (rendered
			   only while the peer's entry is actually served). Each hint rides its
			   own row instead of piling up at the card's tail. */
			var bodyContent = E("div", { className: "pc-body" },
				fold("sec.preset",
					E("div", { className: "pc-row" },
						E("span", { className: "pc-rowLabel" }, t("python.label") + ":"),
						E("div", { className: "pc-seg" },
							pythonOptions.map(function (o) {
								return E("button", {
									key: o.id,
									type: "button",
									className: "pc-segBtn" + (pythonRuntime === o.value ? " pc-segActive" : ""),
									onClick: function () { writePython(o.value); },
								}, o.label);
							}),
						),
					),
					E("p", { className: "pc-hint" }, t("python.hint")),
				),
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
					// Guarded two-stage registration: slots.inject(hole, cb) is
					// slots.inject(hole, callback) whose body RETURNS slots.register.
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
