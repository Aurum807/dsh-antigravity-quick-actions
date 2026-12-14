/**
 * Browser half of the quick-actions bundle.
 *
 * Registers one `/` menu source: a short list of ready-made prompts ("recipes")
 * grouped into sections. Picking a row replaces the typed `/query` token with
 * the recipe's prompt text, so the composer is left holding a finished
 * instruction and the caret keeps going after it.
 *
 * The list is the built-in catalog below, merged with an optional workspace
 * file `.dsh/quick-actions.json` read through the existing `workspaceFiles`
 * Remote. A missing, unreadable, or malformed file falls back to the built-ins,
 * so the menu never breaks on a bad edit.
 */
window.__ModuleLoader__.load({
  // Must equal the package name: the client module loader keys every entry by
  // its package name, and a factory registered under any other id leaves the
  // package's row unsatisfied. The loader then re-executes the bundle through
  // the row's fallback URL, the second execution trips the duplicate-factory
  // guard, and the page boot fails. Keep this in step with package.json.
  id: 'dsh-antigravity-quick-actions',
  factory() {
    'use strict'

    const NS = 'quick-actions'
    const CATALOG_FILE = '.dsh/quick-actions.json'
    const CACHE_TTL_MS = 8000

    /** Chrome strings; `lang` lets the pick path choose the built-in catalog half. */
    const zh = {
      lang: 'zh',
      'section.writing': '写作',
      'section.coding': '编码',
      'section.research': '研究',
      'section.session': '会话',
      'section.docs': '文档',
      'section.custom': '自定义',
      'help.name': 'Add your own',
      'help.description': '在工作区的 .dsh/quick-actions.json 里增删改',
      'problem.name': 'Broken list',
      'problem.json': '文件名对，但内容不是合法 JSON',
      'problem.entries': '能解析，但没有一条带 name 和 text',
      'problem.text': '请帮我检查工作区的 .dsh/quick-actions.json：它现在没能被解析成可用的快捷操作（可能是 JSON 语法错误，或者有条目缺少 name / text）。先读文件找出问题，修好它，然后告诉我改了什么、现在有几条可用。',
      'help.text': '请帮我在工作区的 .dsh/quick-actions.json 里添加一条快捷操作。文件格式：{"actions":[{"id":"weekly","name":"写周报","section":"写作","description":"把本周的工作整理成周报","text":"请根据下面的素材写一份周报：\\n\\n"}]}。字段 name 与 text 必填，id、section、description 可选；同名 id 会覆盖内置条目。加好后告诉我文件现在有几条。',
    }
    const en = {
      lang: 'en',
      'section.writing': 'Writing',
      'section.coding': 'Coding',
      'section.research': 'Research',
      'section.session': 'Session',
      'section.docs': 'Documents',
      'section.custom': 'Custom',
      'help.name': 'How to add your own',
      'help.description': 'Edit .dsh/quick-actions.json in the workspace',
      'problem.name': 'The list has an error',
      'problem.json': 'Right file name, but not valid JSON',
      'problem.entries': 'Parses, but no entry has both name and text',
      'problem.text': 'Check .dsh/quick-actions.json in this workspace: it does not parse into usable quick actions (either a JSON syntax error, or an entry missing name / text). Read the file, find the problem, fix it, then tell me what changed and how many entries work now.',
      'help.text': 'Add a quick action to .dsh/quick-actions.json in this workspace. Format: {"actions":[{"id":"weekly","name":"Weekly report","section":"Writing","description":"Turn this week\'s work into a report","text":"Write a weekly report from the notes below:\n\n"}]}. name and text are required; id, section, and description are optional, and a matching id overrides a built-in entry. Then tell me how many entries the file holds.',
    }

    /**
     * Built-in recipes. `zh` / `en` carry the localized label, the one-line
     * description, and the prompt that lands in the composer. `keys` are extra
     * search terms (English aliases, pinyin-ish spellings) that never render.
     */
    const BUILTINS = [
      {
        id: 'summarize',
        section: 'writing',
        keys: ['summarize', 'summary', 'zongjie', 'yaodian'],
        zh: { name: '总结要点', description: '先说结论，再列要点和下一步', text: '请总结下面内容的要点：先给一句话结论，再列 3–6 条要点，最后给出可执行的下一步。\n\n' },
        en: { name: 'Summarize', description: 'Conclusion first, then points and next steps', text: 'Summarize the following: a one-sentence conclusion first, then 3–6 bullet points, then concrete next steps.\n\n' },
      },
      {
        id: 'polish',
        section: 'writing',
        keys: ['polish', 'rewrite', 'runse', 'gaiXie'],
        zh: { name: '润色改写', description: '保留原意，去掉冗余，表达更专业', text: '请润色下面的文字：保持原意，去掉冗余，让表达更清晰更专业。直接给出改写后的版本，不要解释改了什么。\n\n' },
        en: { name: 'Polish', description: 'Keep the meaning, cut filler, sound professional', text: 'Polish the text below: keep the meaning, cut filler, make it clearer and more professional. Return the rewritten text only.\n\n' },
      },
      {
        id: 'translate-en',
        section: 'writing',
        keys: ['translate', 'english', 'fanyi'],
        zh: { name: '译成英文', description: '地道英文，保留术语和格式', text: '请把下面的内容翻译成地道的英文，保留术语、数字和格式，不要添加解释。\n\n' },
        en: { name: 'To English', description: 'Natural English, terms and formatting kept', text: 'Translate the following into natural English. Keep terms, numbers, and formatting; add no commentary.\n\n' },
      },
      {
        id: 'translate-zh',
        section: 'writing',
        keys: ['translate', 'chinese', 'fanyi'],
        zh: { name: '译成中文', description: '通顺中文，保留术语和格式', text: '请把下面的内容翻译成通顺的中文，保留术语、数字和格式，不要添加解释。\n\n' },
        en: { name: 'To Chinese', description: 'Fluent Chinese, terms and formatting kept', text: 'Translate the following into fluent Chinese. Keep terms, numbers, and formatting; add no commentary.\n\n' },
      },
      {
        id: 'outline',
        section: 'writing',
        keys: ['outline', 'dagang'],
        zh: { name: '列大纲', description: '给主题，出章节结构和要点', text: '请为下面这个主题列一份结构化大纲：先说明目标读者和核心观点，再给出 3–5 个一级章节及各章节要点。\n\n主题：' },
        en: { name: 'Outline', description: 'Chapters and points for a topic', text: 'Outline this topic: state the intended reader and the core claim first, then 3–5 top-level sections with their key points.\n\nTopic: ' },
      },
      {
        id: 'shorten',
        section: 'writing',
        keys: ['shorten', 'condense', 'suoduan'],
        zh: { name: '压缩到一半', description: '只留结论、数字和关键论据', text: '请把下面的内容压缩到大约一半长度：只保留结论、关键数字和必要的论据，删掉铺垫和重复表述。\n\n' },
        en: { name: 'Shorten', description: 'Keep conclusions, numbers, key evidence', text: 'Cut the following to about half its length: keep conclusions, key numbers, and necessary evidence; drop setup and repetition.\n\n' },
      },
      {
        id: 'explain-code',
        section: 'coding',
        keys: ['explain', 'code', 'jieshi'],
        zh: { name: '解释代码', description: '做什么、关键流程、边界与风险', text: '请解释下面这段代码：它做什么、关键流程是什么、有哪些边界条件和潜在风险。按要点说明。\n\n' },
        en: { name: 'Explain code', description: 'What it does, flow, edges, risks', text: 'Explain the code below: what it does, its key flow, its edge cases, and its risks. Use bullet points.\n\n' },
      },
      {
        id: 'review-code',
        section: 'coding',
        keys: ['review', 'shencha'],
        zh: { name: '代码审查', description: '按严重程度列出问题与改法', text: '请审查下面的代码：指出 bug、边界情况、可读性和性能问题，按严重程度排序，每条给出具体修改建议。\n\n' },
        en: { name: 'Review code', description: 'Issues by severity, each with a fix', text: 'Review the code below: list bugs, edge cases, readability and performance problems by severity, each with a concrete fix.\n\n' },
      },
      {
        id: 'debug',
        section: 'coding',
        keys: ['debug', 'error', 'paicuo'],
        zh: { name: '定位问题', description: '从报错找根因，给最小修复', text: '下面是我遇到的报错和相关代码。请定位根因，给出最小修复方案，并说明怎么验证修好了。先不要大改结构。\n\n报错：\n\n代码：\n\n' },
        en: { name: 'Debug', description: 'Root cause and smallest fix', text: 'Here is an error and the related code. Find the root cause, give the smallest fix, and say how to verify it. Do not restructure anything yet.\n\nError:\n\nCode:\n\n' },
      },
      {
        id: 'add-tests',
        section: 'coding',
        keys: ['tests', 'unittest', 'ceshi'],
        zh: { name: '补单元测试', description: '正常路径、边界、失败路径', text: '请为下面的代码补单元测试：覆盖正常路径、边界条件和失败路径，说明每个用例在验证什么。\n\n' },
        en: { name: 'Add tests', description: 'Happy path, edge cases, failures', text: 'Add unit tests for the code below: cover the happy path, edge cases, and failure paths, and say what each case checks.\n\n' },
      },
      {
        id: 'refactor',
        section: 'coding',
        keys: ['refactor', 'chonggou'],
        zh: { name: '重构方案', description: '保持行为不变，分步改', text: '请给出下面代码的重构方案：先说明现有问题，再给出分步改动和改后的代码，要求行为保持不变。\n\n' },
        en: { name: 'Refactor', description: 'Same behavior, changed in steps', text: 'Propose a refactor of the code below: state the current problems, then give the steps and the resulting code, with behavior unchanged.\n\n' },
      },
      {
        id: 'research',
        section: 'research',
        keys: ['research', 'diaoyan', 'investigate'],
        zh: { name: '深度调研', description: '结论、证据、分歧和不确定处', text: '请就下面这个主题做一次调研：给出关键结论、支撑证据、不同观点，以及目前还不确定的地方，并注明信息来源。\n\n主题：' },
        en: { name: 'Research', description: 'Findings, evidence, disagreement, gaps', text: 'Research this topic: give the key findings, the evidence behind them, the competing views, and what remains uncertain, with sources.\n\nTopic: ' },
      },
      {
        id: 'compare',
        section: 'research',
        keys: ['compare', 'options', 'duibi'],
        zh: { name: '方案对比', description: '成本/风险/维护/场景，最后推荐', text: '请对比下面几个方案：从成本、风险、可维护性、适用场景四个维度给出结论，最后明确推荐一个并说明理由。\n\n方案：' },
        en: { name: 'Compare options', description: 'Cost, risk, upkeep, fit — then a pick', text: 'Compare these options on cost, risk, maintainability, and fit. End with one clear recommendation and why.\n\nOptions: ' },
      },
      {
        id: 'plan-tasks',
        section: 'research',
        keys: ['plan', 'tasks', 'chaiJie'],
        zh: { name: '拆解任务', description: '顺序、依赖、验收标准', text: '请把下面这件事拆成可执行的任务清单：标注执行顺序、依赖关系和每项的验收标准。\n\n' },
        en: { name: 'Break down tasks', description: 'Order, dependencies, done criteria', text: 'Break this into an executable task list: order, dependencies, and the acceptance criteria for each item.\n\n' },
      },
      {
        id: 'set-goal',
        section: 'session',
        keys: ['goal', 'mubiao'],
        zh: { name: '设为目标', description: '持续执行直到完成', text: '请把下面这件事设为一个目标并持续推进，直到满足完成条件；每轮汇报进度和阻塞。\n\n目标：' },
        en: { name: 'Set a goal', description: 'Keep working until done', text: 'Set this as a goal and keep working toward it until the completion condition holds, reporting progress and blockers each round.\n\nGoal: ' },
      },
      {
        id: 'schedule',
        section: 'session',
        keys: ['schedule', 'timer', 'dingshi'],
        zh: { name: '定时执行', description: '配成周期性任务并给出触发规则', text: '请把下面这件事配置成一个定时任务，告诉我确切的触发规则，并说明第一次执行的时间。\n\n任务：' },
        en: { name: 'Schedule it', description: 'Recurring task with exact trigger', text: 'Turn this into a scheduled task: give the exact recurrence rule and when it first fires.\n\nTask: ' },
      },
      {
        id: 'delegate',
        section: 'session',
        keys: ['delegate', 'subagent', 'weipai'],
        zh: { name: '委派子代理', description: '并行拆分，最后汇总', text: '请把下面这件事拆成若干独立部分交给子代理并行处理，最后汇总成一份结果。\n\n要委派的事：' },
        en: { name: 'Delegate', description: 'Split across subagents, then merge', text: 'Split this into independent pieces and hand them to subagents in parallel, then merge the results into one answer.\n\nWhat to delegate: ' },
      },
      {
        id: 'make-ppt',
        section: 'docs',
        keys: ['ppt', 'slides', 'keynote'],
        zh: { name: '做 PPT', description: '按主题生成演示文稿', text: '请帮我做一份 PPT，主题：' },
        en: { name: 'Make a deck', description: 'Build slides from a topic', text: 'Build me a slide deck on this topic: ' },
      },
      {
        id: 'make-xlsx',
        section: 'docs',
        keys: ['excel', 'xlsx', 'biaoge'],
        zh: { name: '做表格', description: '生成可直接打开的表格文件', text: '请帮我做一个可以直接打开的表格文件，内容是：' },
        en: { name: 'Build a spreadsheet', description: 'A workbook you can open right away', text: 'Build an openable spreadsheet whose contents are: ' },
      },
      {
        id: 'make-doc',
        section: 'docs',
        keys: ['docx', 'word', 'wendang'],
        zh: { name: '写 Word 文档', description: '排版好的正式文档', text: '请帮我写一份 Word 文档，标题与要点：' },
        en: { name: 'Write a document', description: 'A formatted Word document', text: 'Write a Word document titled and covering: ' },
      },
      {
        id: 'make-page',
        section: 'docs',
        keys: ['page', 'html', 'widget', 'yemian'],
        zh: { name: '生成小页面', description: '打开就能用的小工具页面', text: '请帮我做一个打开就能用的小页面，用途：' },
        en: { name: 'Build a page', description: 'A small tool page ready to use', text: 'Build a small page I can open and use right away, for: ' },
      },
    ]

    /**
     * Chinese synonyms, kept beside the recipes instead of inside `keys` so the
     * table above stays readable. A user typing /翻译 or /幻灯片 has no reason
     * to know that the recipe is spelled `translate-en`.
     */
    const ALIASES = {
      summarize: ['摘要', '总结', '要点'],
      polish: ['润色', '改写', '改一下'],
      'translate-en': ['翻译', '英文', '译成英文'],
      'translate-zh': ['翻译', '中文', '译成中文'],
      outline: ['大纲', '提纲', '框架'],
      shorten: ['压缩', '缩短', '精简'],
      'explain-code': ['解释', '讲解', '看懂'],
      'review-code': ['审查', '审查代码', '检查代码'],
      debug: ['调试', '报错', '错误', '修 bug'],
      'add-tests': ['测试', '单测', '单元测试'],
      refactor: ['重构', '整理代码'],
      research: ['调研', '研究', '查一下'],
      compare: ['对比', '比较', '选型'],
      'plan-tasks': ['计划', '拆解', '任务'],
      'set-goal': ['目标', '持续做'],
      schedule: ['定时', '计划任务', '每天'],
      delegate: ['委派', '子代理', '并行'],
      'make-ppt': ['幻灯片', '演示', 'ppt'],
      'make-xlsx': ['表格', '电子表格', 'excel'],
      'make-doc': ['文档', 'word'],
      'make-page': ['页面', '网页', '小工具'],
    }

    const BUILTIN_BY_ID = new Map(BUILTINS.map(entry => [entry.id, entry]))

    /** Case-insensitive prefix / substring match score for one candidate text. */
    function score(haystack, needle) {
      if (needle === '') return 1
      const text = haystack.toLowerCase()
      if (text.startsWith(needle)) return 100
      if (text.includes(needle)) return 50
      return 0
    }

    /** Best score over every searchable field of one action. */
    function actionScore(action, needle) {
      let best = 0
      for (const field of [action.name, action.description ?? '', ...action.keys]) {
        best = Math.max(best, score(field, needle))
      }
      return best
    }

    /** Turn one raw file entry into the normalized shape the source renders. */
    function normalizeCustom(raw, index) {
      if (raw === null || typeof raw !== 'object') return undefined
      const name = typeof raw.name === 'string' ? raw.name.trim() : ''
      let text = typeof raw.text === 'string' ? raw.text : ''
      const skill = typeof raw.skill === 'string' ? raw.skill.trim() : ''
      if (skill !== '') text = `/${skill} ${text}`
      if (name === '' || text === '') return undefined
      const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim() : `custom-${index}`
      return {
        id,
        section: typeof raw.section === 'string' && raw.section.trim() !== '' ? raw.section.trim() : undefined,
        name,
        description: typeof raw.description === 'string' ? raw.description : undefined,
        keys: Array.isArray(raw.keywords) ? raw.keywords.filter(item => typeof item === 'string') : [],
        text,
        custom: true,
      }
    }

    return {
      /**
       * `remote.workspaceFiles` is deliberately not an injected service: an
       * absent namespace degrades to the built-in catalog instead of
       * stalling plugin activation.
       */
      inject: ['inputTriggers', 'sessions', 'remote', 'locale'],

      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'quick-actions: dictionaries')
        const t = ctx.locale.bind(NS)

        /**
         * Section headings stay English while descriptions follow the composer
         * language, so a row reads the way the built-in rows of this app do:
         * an English key first, an understandable line after it.
         */
        const sectionOf = (key) => {
          const titles = { writing: 'Writing', coding: 'Coding', research: 'Research', session: 'Session', docs: 'Documents', custom: 'Custom' }
          return titles[key] ?? key
        }

        /** The composer's language right now: a switch must not need a reinstall. */
        const currentLang = () => (t('lang') === 'zh' ? 'zh' : 'en')

        /** Built-in half resolved for one language, in authored order. */
        const builtinsFor = (lang) => BUILTINS.map(entry => {
          const copy = entry[lang] ?? entry.en
          return {
            id: entry.id,
            section: sectionOf(entry.section),
            name: entry.en.name,
            description: copy.description,
            keys: [...entry.keys, ...(ALIASES[entry.id] ?? [])],
            text: copy.text,
          }
        })

        /** sessionId -> { at, actions, customCount }; single-flight per session. */
        const cache = new Map()
        const inflight = new Map()

        const readCatalogText = async (sessionId, signal) => {
          const files = ctx.remote.workspaceFiles
          if (files === undefined || typeof files.read !== 'function') return ''
          if (typeof ctx.sessions.using !== 'function') return ''
          try {
            return await ctx.sessions.using(sessionId, { source: 'quick-actions', signal }, async () => {
              try {
                const page = await files.read(sessionId, CATALOG_FILE, {}, signal)
                return typeof page?.text === 'string' ? page.text : ''
              } catch {
                // Missing file, unsupported backend, or a sandbox refusal: built-ins stand in.
                return ''
              }
            })
          } catch {
            // Aborted or unbound session: the caller falls back rather than showing a failure.
            return ''
          }
        }

        const loadActions = (sessionId, lang, signal) => {
          const key = `${sessionId}\u0000${lang}`
          const cached = cache.get(key)
          if (cached !== undefined && Date.now() - cached.at < CACHE_TTL_MS) return Promise.resolve(cached)
          const running = inflight.get(key)
          if (running !== undefined) return running
          const promise = (async () => {
            const raw = await readCatalogText(sessionId, signal)
            let parsed
            let problem
            try {
              parsed = raw === '' ? undefined : JSON.parse(raw)
            } catch {
              problem = 'json'
            }
            const listed = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.actions) ? parsed.actions : []
            const custom = listed.map(normalizeCustom).filter(entry => entry !== undefined)
            // A file that holds entries but yields none is the case users
            // cannot diagnose from the menu alone: say so instead of hiding it.
            if (problem === undefined && listed.length > 0 && custom.length === 0) problem = 'entries'
            const builtins = builtinsFor(lang)
            const byId = new Map(builtins.map(entry => [entry.id, entry]))
            const order = builtins.map(entry => entry.id)
            for (const entry of custom) {
              const base = byId.get(entry.id)
              if (base !== undefined) {
                byId.set(entry.id, {
                  ...base,
                  ...entry,
                  keys: entry.keys.length > 0 ? entry.keys : base.keys,
                  section: entry.section ?? base.section,
                })
              } else {
                byId.set(entry.id, entry)
                order.push(entry.id)
              }
            }
            const entry = {
              at: Date.now(),
              customCount: custom.length,
              problem,
              // Section keys keep authored order: built-in groups first, then
              // whatever sections the user's file introduced.
              actions: order.map(id => byId.get(id)).filter(Boolean),
            }
            cache.set(key, entry)
            return entry
          })()
          const tracked = promise.finally(() => {
            if (inflight.get(key) === tracked) inflight.delete(key)
          })
          inflight.set(key, tracked)
          return tracked
        }

        /** Module-level pick payloads, keyed by the value the menu hands back. */
        const picks = new Map()

        const source = {
          trigger: '/',
          name: 'quick',
          order: -1,
          async candidates(session, { query, signal }) {
            if (ctx.sessions.subagentAddress?.(session.sessionId) !== undefined) return []
            let state
            try {
              state = await loadActions(session.sessionId, currentLang(), signal)
            } catch {
              // A failed catalog read must never take the menu down with it.
              state = { actions: builtinsFor(currentLang()), customCount: 0 }
            }
            if (signal.aborted) return []
            const needle = query.trim().toLowerCase()
            // One heading per section, and a heading only when the row after it
            // carries it: the view prints a title whenever it differs from the
            // previous row's, so same-section rows must stay contiguous.
            const sectionRank = new Map()
            for (const action of state.actions) {
              if (!sectionRank.has(action.section)) sectionRank.set(action.section, sectionRank.size)
            }
            const ranked = state.actions
              .map((action, index) => ({ action, index, hit: actionScore(action, needle) }))
              .filter(row => row.hit > 0)
              .sort((a, b) => b.hit - a.hit || a.index - b.index)
            if (needle === '') {
              // Browsing: authored order, sections kept together.
              ranked.sort((a, b) => sectionRank.get(a.action.section) - sectionRank.get(b.action.section) || a.index - b.index)
            } else {
              // Searching: the section holding the best match leads, and rows
              // stay grouped under it — a repeated heading reads as a new group.
              const lead = new Map()
              for (const row of ranked) {
                if (!lead.has(row.action.section)) lead.set(row.action.section, lead.size)
              }
              ranked.sort((a, b) => lead.get(a.action.section) - lead.get(b.action.section) || b.hit - a.hit || a.index - b.index)
            }
            const seen = new Set()
            const items = []
            for (const { action } of ranked) {
              // Identity is the id: two entries may share a label, but each
              // value already carries its own session and id.
              if (seen.has(action.id)) continue
              seen.add(action.id)
              const value = `qa:${session.sessionId}:${action.id}`
              picks.set(value, action)
              items.push({
                name: action.name,
                description: action.description,
                // Always present: the view suppresses the raw source-name title
                // exactly when a row carries a section.
                section: action.section ?? t('section.custom'),
                value,
              })
            }
            if (state.problem !== undefined && needle === '') {
              const value = `qa:${session.sessionId}:__problem`
              picks.set(value, { id: '__problem', text: t('problem.text') })
              items.push({
                name: t('problem.name'),
                description: t(`problem.${state.problem}`),
                section: sectionOf('custom'),
                value,
              })
            }
            if (state.problem === undefined && state.customCount === 0 && needle === '') {
              const value = `qa:${session.sessionId}:__help`
              picks.set(value, { id: '__help', text: t('help.text') })
              items.push({
                name: t('help.name'),
                description: t('help.description'),
                section: sectionOf('custom'),
                value,
              })
            }
            return items
          },
          onPick({ candidate, action }) {
            if (action !== 'pick') return undefined
            const picked = picks.get(candidate.value ?? '')
            if (picked === undefined) return undefined
            return { text: picked.text }
          },
        }

        ctx.effect(() => {
          const unregister = ctx.inputTriggers.registerSource(source)
          return () => {
            unregister()
            cache.clear()
            inflight.clear()
            picks.clear()
          }
        }, 'quick-actions: / menu source')

        ctx.on('connection/reset', () => {
          cache.clear()
          inflight.clear()
        })
      },
    }
  },
})
