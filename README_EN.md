# dsh-ptc-cordis-preset

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[简体中文](README.md) | English

> [!IMPORTANT]
> **No installation needed on DSH 0.4.1-alpha.1 or later.** Choose the built-in **Agent mode** when starting a session.

Agent mode includes both tool orchestration (`run_code`) and read-only runtime inspection (`cordis_inspect`). This plugin is no longer maintained and will not receive further releases.

## Still using an older DSH release?

On DSH 0.2.2-rc.1 through the 0.4.0 series, use the final release, [v0.34.0](https://github.com/KannaKuron/dsh-ptc-cordis-preset/releases/tag/v0.34.0), if you need both features in one session. For Web, run:

```bash
dsh plugin --profile web add dsh-ptc-cordis-preset@0.34.0
```

Restart DSH and select **PTC Creation mode** for a new session.

Based on the built-in presets and skills from [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [MIT](LICENSE)
