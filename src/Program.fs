module Program

open System
open Fable.Core
open Fable.Core.JsInterop

// ---------- DOM ----------

[<AllowNullLiteral>]
type IElement =
    abstract innerHTML: string with get, set
    abstract textContent: string with get, set
    abstract className: string with get, set
    abstract getAttribute: string -> string
    abstract setAttribute: string * string -> unit
    abstract closest: string -> IElement

type IEvent =
    abstract target: IElement

type IKeyboardEvent =
    abstract code: string
    abstract shiftKey: bool
    abstract altKey: bool
    abstract ctrlKey: bool
    abstract metaKey: bool
    abstract repeat: bool
    abstract preventDefault: unit -> unit

type IDocument =
    abstract getElementById: string -> IElement
    abstract addEventListener: string * System.Func<obj, unit> -> unit

[<Emit "document">]
let private doc: IDocument = jsNative

let private el id = doc.getElementById id

// ---------- Three.js 桥 ----------

type ICubeScene =
    abstract rotate: string -> unit
    abstract play: string[] -> unit
    abstract reset: unit -> unit
    abstract scramble: unit -> unit
    abstract undo: unit -> unit
    abstract setSpeed: float -> unit

[<Import("createCubeScene", "./CubeScene.js")>]
let private createCubeScene: (obj * obj) -> obj = jsNative

[<Import("expandFormula", "./CubeScene.js")>]
let private expandFormula: string -> string[] = jsNative

// ---------- 公式库 ----------

type Formula =
    { id: string
      name: string
      note: string
      text: string }

type Level =
    { label: string
      desc: string
      formulas: Formula list }

let private f id name note text = { id = id; name = name; note = note; text = text }

let private levels: Level list =
    [ { label = "入门 · 基础手法"
        desc = "只用 U D L R F B 六个面层字母与 ' / 2 后缀，先熟悉每个字母对应哪一面、往哪转。"
        formulas =
          [ f "l1a" "右手触发器（勾上回下）" "最经典的四步连动，层先法里使用频率最高。反复点字母感受右手手法。" "R U R' U'"
            f "l1b" "左手触发器" "右手触发器的左面镜像，用于左侧角块与棱块插入。" "L' U' L U"
            f "l1c" "三步插入" "取出角块／棱块再放回的最短手法，F2L 的基础。" "R U R'"
            f "l1d" "六步重复触发器" "把右手触发器连做两遍，回到原点，用来练手感与节奏。" "R U R' U' R U R' U'"
            f "l1e" "半圈转法" "后缀 2 表示转 180°，顺逆方向相同。" "R2 U2 F2" ] }
      { label = "初级 · 层先法七步"
        desc = "经典七步还原法，每步记 1～2 条公式即可复原任意打乱的三阶魔方。"
        formulas =
          [ f "l2a" "第一层：白色角块万能公式" "把角块放到目标槽上方，重复此公式直到白色朝下、侧面颜色对齐。" "R U R' U'"
            f "l2b" "第二层：中层棱块右送" "顶层棱块侧面颜色对齐中心后，若顶面颜色属于右侧，用这条把它送入右槽。" "U R U' R' U' F' U F"
            f "l2c" "第二层：中层棱块左送" "顶面颜色属于左侧时使用，是右送公式的镜像。" "U' L' U L U F U' F'"
            f "l2d" "顶面黄色十字" "从点状→小拐角→一字→十字，按情况重复 1～3 次。" "F R U R' U' F'"
            f "l2e" "顶面全黄：小鱼公式 Sune" "唯一黄色角放在左前（鱼头朝左下），保持十字完好翻转三个顶角。" "R U R' U R U2 R'"
            f "l2f" "顶角归位：尼古拉斯公式" "循环换位三个顶层角块，把它们送进正确的角槽。" "U R U' L' U R' U' L"
            f "l2g" "顶角翻色触发器" "魔方倒置（白顶）时反复执行，把朝下的黄色贴面翻上来。" "R' D' R D" ] }
      { label = "中级 · F2L 与 OLL"
        desc = "进入 CFOP：出现整体旋转 x/y/z、小写双层 r/f、括号分组 () 与 ()2。"
        formulas =
          [ f "l3a" "F2L 基本情况" "角棱已配对时的标准入槽手法。" "R U' R'"
            f "l3b" "F2L 分离角棱" "角棱同色相连时用这条分开再重组。" "R U R' U' R U R'"
            f "l3c" "F2L 含整体旋转" "y' 表示整个魔方按 U' 方向转，换一个持握角度再做左手公式。" "y' R' U' R"
            f "l3d" "OLL 反小鱼 Anti-Sune" "小鱼公式的镜像／逆形态，处理另一种顶角朝向。" "R U2 R' U' R U' R'"
            f "l3e" "OLL 双小鱼 Double Sune" "两条 Sune 组合，一次处理较复杂的顶角朝向。" "R U R' U R U' R' U R U2 R'"
            f "l3f" "OLL 点状（含小写 f）" "小写 f 表示前两层一起转；用于顶面无黄色棱的「点」情况。" "F R U R' U' F' f R U R' U' f'"
            f "l3g" "OLL T 形（含小写 r）" "小写 r 表示右边两层一起转。" "r U R' U' r' F R F'"
            f "l3h" "括号分组重复" "() 内是一组连贯手法，括号外 2 表示整组做两遍。" "(R U R' U')2" ] }
      { label = "高级 · PLL 与中层公式"
        desc = "完整 CFOP 收尾：长公式、M/E/S 中间层、x 整体旋转、括号嵌套分组。"
        formulas =
          [ f "l4a" "PLL T-perm" "交换一对相邻角块与一对相邻棱块，最常用的 PLL 之一。" "R U R' U' R' F R2 U' R' U' R U R' F'"
            f "l4b" "PLL Jb-perm" "相邻角块与相邻棱块的另一种换法。" "R U R' F' R U R' U' R' F R2 U' R' U'"
            f "l4c" "PLL Ua-perm（M 层）" "M 是与 L 同方向的中层，用 M 做三棱换最顺手。" "M2 U M U2 M' U M2"
            f "l4d" "PLL H-perm" "对换两组相对棱块，纯 M 层公式。" "M2 U M2 U2 M2 U M2"
            f "l4e" "PLL Z-perm" "对换两组相邻棱块。" "M2 U M2 U M' U2 M2 U2 M' U2"
            f "l4f" "PLL Ra-perm（含 x）" "x 与 x' 是整体旋转，用来把公式转到顺手的持握方向。" "x R' U R' D2 R U' R' D2 R2 x'"
            f "l4g" "PLL F-perm（含括号）" "括号把一段连贯手法标成一组，便于记忆。" "R' U' F' (R U R' U') R' F R2 U' R' U' R U R' U R"
            f "l4h" "PLL E-perm" "对换两组对角角块，x' 开头 x 结尾保持持握。" "x' R U' R' D R U R' D' R U R' D R U' R' D' x" ] } ]

// ---------- 状态 ----------

type State =
    { level: int
      formulaId: string
      activeIndex: int
      lastToken: string
      playing: bool
      pending: string }

let mutable private state =
    { level = 0
      formulaId = "l1a"
      activeIndex = -1
      lastToken = ""
      playing = false
      pending = "" }

// 键位 → 记号字母（x/y/z 本身就是小写记号）
let private keyToFace =
    Map.ofList
        [ "KeyU", "U"; "KeyD", "D"; "KeyL", "L"; "KeyR", "R"; "KeyF", "F"; "KeyB", "B"
          "KeyM", "M"; "KeyE", "E"; "KeyS", "S"
          "KeyX", "x"; "KeyY", "y"; "KeyZ", "z" ]

let private faceToKey =
    keyToFace |> Map.toList |> List.map (fun (k, v) -> v, k.Substring(3)) |> Map.ofList

// 某个 token 的键盘按法，用于按钮悬停提示
let private keyHintForToken (t: string) =
    let face = string t.[0]
    let letter =
        match Map.tryFind face faceToKey with
        | Some k -> k
        | None -> face.ToUpperInvariant()
    let wide = face <> face.ToUpperInvariant() && "UDLRFB".Contains(face.ToUpperInvariant())
    let keys =
        (if wide then "Option+" else "") + letter
        + (if t.EndsWith("'") then "（Shift 或先按 '）" elif t.EndsWith("2") then "（先按 2）" else "")
    keys

let private currentLevel () = levels.[state.level]
let private currentFormula () =
    currentLevel().formulas |> List.find (fun x -> x.id = state.formulaId)

let private esc (s: string) =
    s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;")

let private render () =
    let lv = currentLevel ()
    let fo = currentFormula ()
    let tokens = expandFormula fo.text

    // 难度标签
    for i in 0 .. levels.Length - 1 do
        let b = el (sprintf "levelTab%d" i)
        b.className <- if i = state.level then "level-tab active" else "level-tab"
    el("levelDesc").textContent <- lv.desc

    // 公式列表
    el("formulaList").innerHTML <-
        lv.formulas
        |> List.map (fun x ->
            let cls = if x.id = state.formulaId then "formula-item active" else "formula-item"
            sprintf "<button class=\"%s\" data-action=\"formula\" data-id=\"%s\"><b>%s</b><span>%s</span></button>"
                cls x.id (esc x.name) (esc x.note))
        |> String.concat ""

    // 公式详情
    el("formulaName").textContent <- fo.name
    el("formulaNote").textContent <- fo.note
    el("tokenCount").textContent <- sprintf "共 %d 步 · 点击字母或直接敲键盘执行" tokens.Length
    el("formulaTokens").innerHTML <-
        tokens
        |> Array.mapi (fun i t ->
            let cls = if i = state.activeIndex then "token active" else "token"
            sprintf "<button class=\"%s\" data-token=\"%s\" title=\"点击执行 %s · 快捷键 %s\">%s</button>"
                cls t t (keyHintForToken t) t)
        |> String.concat ""

    // 状态
    let status =
        if state.playing then sprintf "正在执行：%s" state.lastToken
        elif state.lastToken <> "" then sprintf "已执行：%s · 可继续点击字母或播放整条公式" state.lastToken
        else "选择难度与公式，点击公式中的字母即可看到魔方转动"
    el("status").textContent <- status

    let hint = el "keyPending"
    if state.pending = "" then
        hint.className <- "key-pending"
        hint.textContent <- "快捷键就绪：直接敲字母转动 · Shift 逆时针 · Option 双层 · Space 播放"
    else
        hint.className <- "key-pending on"
        hint.textContent <- sprintf "待用前缀：%s → 下一个字母将执行 <%s>，再按一次取消" state.pending state.pending

// ---------- 回调 ----------

let private callbacks =
    createObj
        [ "onMove" ==> System.Func<string, int, unit>(fun token idx ->
            state <- { state with lastToken = token; activeIndex = idx; playing = true }
            render ())
          "onIdle" ==> System.Func<unit, unit>(fun () ->
            state <- { state with playing = false; activeIndex = -1 }
            render ()) ]

let private scene: ICubeScene = createCubeScene (el "cubeCanvas", callbacks) :?> ICubeScene

// ---------- 交互 ----------

let private selectLevel n =
    let lv = levels.[n]
    state <- { level = n
               formulaId = lv.formulas.Head.id
               activeIndex = -1
               lastToken = ""
               playing = false
               pending = "" }
    scene.reset ()
    render ()

let private selectFormula id =
    state <- { state with formulaId = id; activeIndex = -1; lastToken = ""; playing = false; pending = "" }
    scene.reset ()
    render ()

// 点击字母按钮与键盘快捷键共用同一入口
let private executeToken (t: string) =
    state <- { state with lastToken = t; pending = "" }
    scene.rotate t

let private playCurrent () =
    state <- { state with playing = true; activeIndex = -1 }
    scene.play (expandFormula (currentFormula ()).text)

let private resetAll () =
    scene.reset ()
    state <- { state with lastToken = ""; activeIndex = -1; playing = false; pending = "" }
    render ()

let private setPending (p: string) =
    state <- { state with pending = p }
    render ()

doc.addEventListener(
    "click",
    System.Func<obj, unit>(fun ev ->
        let event = ev :?> IEvent
        let tokenBtn = event.target.closest "[data-token]"
        if not (isNull tokenBtn) then
            executeToken (tokenBtn.getAttribute "data-token")
        else
            let button = event.target.closest "[data-action]"
            if not (isNull button) then
                let action = button.getAttribute "data-action"
                match action with
                | "level" -> selectLevel (int (button.getAttribute "data-level"))
                | "formula" -> selectFormula (button.getAttribute "data-id")
                | "play" -> playCurrent ()
                | "reset" -> resetAll ()
                | "scramble" -> scene.scramble ()
                | "undo" -> scene.undo ()
                | "speed" -> scene.setSpeed (float (button.getAttribute "data-ms"))
                | _ -> ()))

// 键盘快捷键：字母键直接执行对应转动
doc.addEventListener(
    "keydown",
    System.Func<obj, unit>(fun ev ->
        let e = ev :?> IKeyboardEvent
        // Ctrl / Cmd 组合留给浏览器快捷键，不拦截
        if not (e.ctrlKey || e.metaKey) then
            match Map.tryFind e.code keyToFace with
            | Some face when not e.repeat ->
                e.preventDefault ()
                let wide = e.altKey && "UDLRFB".Contains face
                let letter = if wide then face.ToLowerInvariant() else face
                let suffix =
                    if state.pending <> "" then state.pending
                    elif e.shiftKey then "'"
                    else ""
                executeToken (letter + suffix)
            | Some _ -> e.preventDefault ()   // 长按不重复触发
            | None ->
                match e.code with
                | "Digit2" ->
                    e.preventDefault ()
                    setPending (if state.pending = "2" then "" else "2")
                | "Quote" ->
                    e.preventDefault ()
                    setPending (if state.pending = "'" then "" else "'")
                | "Escape" -> if state.pending <> "" then setPending ""
                | "Space" ->
                    e.preventDefault ()
                    if not e.repeat then playCurrent ()
                | "Backspace" ->
                    e.preventDefault ()
                    scene.undo ()
                | "Digit0" ->
                    e.preventDefault ()
                    resetAll ()
                | _ -> ()))

render ()
