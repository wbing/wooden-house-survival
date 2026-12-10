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
    abstract addEventListener: string * System.Func<obj, unit> -> unit

type IEvent =
    abstract target: IElement

type IDocument =
    abstract getElementById: string -> IElement
    abstract addEventListener: string * System.Func<obj, unit> -> unit

[<Emit "document">]
let private doc: IDocument = jsNative

let private el id = doc.getElementById id

// ---------- Three.js 桥 ----------

type IScene =
    abstract sync: obj -> unit
    abstract reset: unit -> unit

[<Import("createGameScene", "./ThreeScene.js")>]
let private createGameScene: (obj * obj) -> obj = jsNative

// ---------- 模型 ----------

type Resources =
    { wood: int
      food: int
      water: int
      stone: int
      coal: int }

type Vitals =
    { warmth: int
      hunger: int
      thirst: int
      energy: int }

type Phase =
    | Playing
    | Won
    | Lost of string

type State =
    { day: int
      hour: int
      res: Resources
      vital: Vitals
      houseLevel: int
      houseHp: int
      traps: int
      fire: int
      landed: bool
      log: (string * string) list
      phase: Phase }

type Action =
    | Eat
    | Drink
    | Rest
    | BuildFire
    | Reinforce
    | SetTrap
    | Explore
    | Restart

let private rnd = Random()
let private clamp v = max 0 (min 100 v)
let private isNight hour = hour < 6 || hour >= 20

let private initialState () =
    { day = 1
      hour = 6
      res = { wood = 2; food = 4; water = 3; stone = 0; coal = 1 }
      vital = { warmth = 72; hunger = 76; thirst = 74; energy = 80 }
      houseLevel = 1
      houseHp = 60
      traps = 0
      fire = 0
      landed = false
      log =
        [ "time", "第 1 天 · 你从天空坠向雪原。"
          "", "落地后将获得一间木屋。用 WASD 移动，靠近资源按 E。" ]
      phase = Playing }

let private addLog tone msg state =
    { state with log = List.truncate 60 ((tone, msg) :: state.log) }

let private spendEnergy amount state =
    { state with vital = { state.vital with energy = clamp (state.vital.energy - amount) } }

let mutable private scene: IScene = Unchecked.defaultof<IScene>
let mutable private state = initialState ()

// ---------- 时间与事件 ----------

let private randomEvent night state =
    let chance = if night then 16 else 6
    if rnd.Next(0, 100) >= chance then
        state
    else
        match rnd.Next(0, 5) with
        | 0 ->
            let protection = state.houseLevel * 2 + state.traps * 2
            let damage = max 0 (7 + rnd.Next(0, 5) - protection)
            if damage > 0 then
                addLog "bad" (sprintf "夜袭！黑影撞上木墙，耐久 -%d。" damage)
                    { state with houseHp = state.houseHp - damage }
            else
                addLog "good" "陷阱拦住了夜袭者，你保住了木屋。"
                    { state with traps = max 0 (state.traps - 1) }
        | 1 ->
            addLog "bad" "暴风雪掠过雪原，体温 -10。"
                { state with vital = { state.vital with warmth = clamp (state.vital.warmth - 10) } }
        | 2 when state.res.wood >= 2 ->
            addLog "good" "流浪商人经过，用 2 木材换到 3 份食物。"
                { state with
                    res =
                        { state.res with
                            wood = state.res.wood - 2
                            food = state.res.food + 3 } }
        | 3 ->
            addLog "good" "你在屋后发现废弃物资：石料 +2，煤炭 +1。"
                { state with
                    res =
                        { state.res with
                            stone = state.res.stone + 2
                            coal = state.res.coal + 1 } }
        | _ ->
            addLog "good" "雪原上的尸体旁有补给：食物 +1。"
                { state with res = { state.res with food = state.res.food + 1 } }

let private checkEnd state =
    if state.houseHp <= 0 then
        addLog "bad" "木屋轰然倒塌，你被风雪吞没。"
            { state with phase = Lost "木屋失守，凛冬夺走了最后的庇护所。" }
    elif state.vital.warmth <= 0 then
        addLog "bad" "体温耗尽，你再也无法动弹。"
            { state with phase = Lost "你在寒冷中失去了意识。" }
    elif state.vital.hunger <= 0 then
        addLog "bad" "饥饿击垮了你。"
            { state with phase = Lost "没有食物，生存走到了尽头。" }
    elif state.vital.thirst <= 0 then
        addLog "bad" "脱水让视线变得模糊。"
            { state with phase = Lost "你倒在了雪地里，再也没能起来。" }
    elif state.day >= 8 && state.houseLevel >= 3 then
        addLog "good" "第七夜过去了。木屋灯火通明，你活了下来。"
            { state with phase = Won }
    else
        state

let rec private advance hours state =
    if hours <= 0 || state.phase <> Playing then
        state
    else
        let nextHour = state.hour + 1
        let day = if nextHour >= 24 then state.day + 1 else state.day
        let hour = nextHour % 24
        let night = isNight hour
        let fireLeft = max 0 (state.fire - 1)
        let warmthDelta =
            if state.fire > 0 then (if night then 1 else -1)
            elif night then -5
            else -2
        let vital =
            { state.vital with
                warmth = clamp (state.vital.warmth + warmthDelta)
                hunger = clamp (state.vital.hunger - 1)
                thirst = clamp (state.vital.thirst - 1)
                energy = clamp (state.vital.energy - (if night && state.fire = 0 then 1 else 0)) }
        let advanced =
            { state with
                day = day
                hour = hour
                fire = fireLeft
                vital = vital }
        let withDawn =
            if hour = 0 then addLog "time" (sprintf "第 %d 天，天亮了。" day) advanced
            else advanced
        advance (hours - 1) (checkEnd (randomEvent night withDawn))

// ---------- 面板行动 ----------

let private actionKey action =
    match action with
    | Eat -> "eat"
    | Drink -> "drink"
    | Rest -> "rest"
    | BuildFire -> "fire"
    | Reinforce -> "reinforce"
    | SetTrap -> "trap"
    | Explore -> "explore"
    | Restart -> "restart"

let private tryAction key =
    match key with
    | "eat" -> Some Eat
    | "drink" -> Some Drink
    | "rest" -> Some Rest
    | "fire" -> Some BuildFire
    | "reinforce" -> Some Reinforce
    | "trap" -> Some SetTrap
    | "explore" -> Some Explore
    | "restart" -> Some Restart
    | _ -> None

let private canDo action state =
    match action with
    | Eat -> state.res.food >= 1
    | Drink -> state.res.water >= 1
    | Rest -> true
    | BuildFire -> state.res.wood >= 3 && state.res.stone >= 1
    | Reinforce -> state.houseLevel < 3 && state.res.wood >= 6 && state.res.stone >= 3
    | SetTrap -> state.traps < 3 && state.res.wood >= 2
    | Explore -> state.vital.energy >= 20
    | Restart -> true

let private applyAction action state =
    match action with
    | Restart ->
        el("gatherWrap").className <- "gather-wrap"
        scene.reset ()
        initialState ()
    | Eat ->
        addLog "good" "你啃下干粮，饱食 +28。"
            { state with
                res = { state.res with food = state.res.food - 1 }
                vital = { state.vital with hunger = clamp (state.vital.hunger + 28) } }
        |> advance 1
    | Drink ->
        addLog "good" "你喝下融雪水，口渴 +32。"
            { state with
                res = { state.res with water = state.res.water - 1 }
                vital = { state.vital with thirst = clamp (state.vital.thirst + 32) } }
        |> advance 1
    | Rest ->
        let delta = if state.fire > 0 then 6 else -3
        addLog "time" "你回到木屋休息了一会儿。"
            { state with
                vital =
                    { state.vital with
                        energy = clamp (state.vital.energy + 32)
                        warmth = clamp (state.vital.warmth + delta) } }
        |> advance 3
    | BuildFire ->
        addLog "good" "篝火燃起，未来 8 小时能保持温暖。"
            { state with
                res =
                    { state.res with
                        wood = state.res.wood - 3
                        stone = state.res.stone - 1 }
                fire = 8
                vital = { state.vital with warmth = clamp (state.vital.warmth + 10) } }
        |> advance 1
    | Reinforce ->
        addLog "good" (sprintf "木屋升级到 Lv.%d，耐久 +40。" (state.houseLevel + 1))
            { state with
                houseLevel = state.houseLevel + 1
                houseHp = state.houseHp + 40
                res =
                    { state.res with
                        wood = state.res.wood - 6
                        stone = state.res.stone - 3 } }
        |> advance 3
    | SetTrap ->
        addLog "good" "你在木屋外设下陷阱，可以抵挡夜袭。"
            { state with
                traps = state.traps + 1
                res = { state.res with wood = state.res.wood - 2 } }
        |> advance 1
    | Explore ->
        match rnd.Next(0, 4) with
        | 0 ->
            addLog "good" "废弃营地：木材 +4，石料 +2。"
                { state with
                    res =
                        { state.res with
                            wood = state.res.wood + 4
                            stone = state.res.stone + 2 } }
        | 1 ->
            addLog "good" "冻湖补给：食物 +3，净水 +2。"
                { state with
                    res =
                        { state.res with
                            food = state.res.food + 3
                            water = state.res.water + 2 } }
        | 2 ->
            addLog "good" "旧矿脉：煤炭 +3，石料 +1。"
                { state with
                    res =
                        { state.res with
                            coal = state.res.coal + 3
                            stone = state.res.stone + 1 } }
        | _ ->
            addLog "bad" "你被黑影追赶，体温 -12。"
                { state with vital = { state.vital with warmth = clamp (state.vital.warmth - 12) } }
        |> spendEnergy 22
        |> advance 4

// ---------- 渲染 ----------

let private statRow name value tone =
    let width = clamp value
    let color = if width <= 25 then "bad" elif width <= 50 then "warn" else tone
    sprintf
        """<div class="stat-row"><div class="label"><span>%s</span><b>%d</b></div><div class="bar %s"><i style="width:%d%%"></i></div></div>"""
        name width color width

let private invSlot glyph name value css =
    sprintf """<div class="slot"><i class="ico %s">%s</i><span>%s</span><b>%d</b></div>""" css glyph name value

let private toolName tool =
    match tool with
    | "axe" -> "斧头"
    | "pickaxe" -> "镐子"
    | "spear" -> "长矛"
    | _ -> "双手"

let private actionButton action name meta enabled =
    sprintf
        """<button class="act" data-action="%s"%s><span class="name">%s</span><span class="meta">%s</span></button>"""
        (actionKey action) (if enabled then "" else " disabled") name meta

let private renderActions state =
    let playing = state.phase = Playing && state.landed
    let ok action = playing && canDo action state
    [ actionButton Eat "吃干粮" "-1 食物 · 饱食 +28" (ok Eat)
      actionButton Drink "喝融雪水" "-1 净水 · 口渴 +32" (ok Drink)
      actionButton Rest "休息" "体力 +32 · 3 小时" (ok Rest)
      actionButton Explore "探索雪原" "高风险高回报 · 4 小时" (ok Explore) ]
    |> String.concat ""

let private renderBuildings state =
    let playing = state.phase = Playing && state.landed
    let ok action = playing && canDo action state
    [ actionButton BuildFire "点燃篝火" "-3 木材 -1 石料" (ok BuildFire)
      actionButton SetTrap "设置陷阱" "-2 木材 · 防夜袭" (ok SetTrap)
      actionButton Reinforce "加固木屋" "-6 木材 -3 石料" (ok Reinforce) ]
    |> String.concat ""

let private render state =
    el("day").textContent <- sprintf "第 %d 天" state.day
    let phaseName = if isNight state.hour then "深夜" elif state.hour < 12 then "清晨" else "午后"
    el("phase").textContent <- sprintf "%s · %02d:00" phaseName state.hour
    el("worldStatus").textContent <-
        if not state.landed then "坠落中"
        elif isNight state.hour then "黑夜 · 危险"
        else sprintf "白昼 · 木屋 Lv.%d" state.houseLevel
    el("intro").className <- if state.landed then "intro hidden" else "intro"

    el("stats").innerHTML <-
        [ statRow "体温" state.vital.warmth "cold"
          statRow "饱食" state.vital.hunger ""
          statRow "口渴" state.vital.thirst "cold"
          statRow "体力" state.vital.energy "" ]
        |> String.concat ""

    el("inventory").innerHTML <-
        [ invSlot "木" "木材" state.res.wood "wood"
          invSlot "食" "食物" state.res.food "food"
          invSlot "水" "净水" state.res.water "water"
          invSlot "石" "石料" state.res.stone "stone"
          invSlot "煤" "煤炭" state.res.coal "coal"
          invSlot "陷" "陷阱" state.traps "trap" ]
        |> String.concat ""
    el("fireState").textContent <-
        if state.fire > 0 then sprintf "篝火剩余 %d 小时" state.fire else "篝火未点燃"

    el("actions").innerHTML <- renderActions state
    el("buildings").innerHTML <- renderBuildings state
    el("log").innerHTML <-
        state.log
        |> List.map (fun (tone, msg) -> sprintf """<div class="log-entry %s">%s</div>""" tone msg)
        |> String.concat ""

    el("goal").textContent <-
        if state.day >= 8 && state.houseLevel < 3 then "夜已过七 · 木屋仍需升级"
        else "目标：活过 7 夜 + 木屋 Lv.3"

    scene.sync (
        createObj [
            "houseLevel" ==> state.houseLevel
            "fire" ==> state.fire
            "night" ==> isNight state.hour
        ]
    )

    let overlay = el "overlay"
    match state.phase with
    | Playing -> overlay.className <- "overlay hidden"
    | Won ->
        el("end-title").textContent <- "你活下来了"
        el("end-text").textContent <-
            sprintf "第七夜过去，木屋耐久 %d。雪原依旧苍茫，但这里已经成了家。" state.houseHp
        overlay.className <- "overlay"
    | Lost reason ->
        el("end-title").textContent <- "求生失败"
        el("end-text").textContent <- reason
        overlay.className <- "overlay"

// ---------- 3D 世界交互 ----------

let private handleWorldAction verb label tool =
    if state.phase = Playing && state.landed then
        let hours, gainLog, resourceChange, energyCost =
            if verb = "狩猎" then
                let gain = rnd.Next(4, 7)
                2,
                sprintf "你用%s猎到一只%s，食物 +%d。" (toolName tool) label gain,
                (fun (r: Resources) -> { r with food = r.food + gain }),
                12
            else
                match label with
                | "枯木" ->
                    let gain = rnd.Next(2, 5)
                    1, sprintf "你抡起%s砍倒一棵枯树，木材 +%d。" (toolName tool) gain,
                    (fun (r: Resources) -> { r with wood = r.wood + gain }), 6
                | "冻石" ->
                    let gain = rnd.Next(1, 3)
                    1, sprintf "你用%s撬下冻石，石料 +%d。" (toolName tool) gain,
                    (fun (r: Resources) -> { r with stone = r.stone + gain }), 7
                | "浆果丛" ->
                    let gain = rnd.Next(1, 4)
                    1, sprintf "你摘到浆果，食物 +%d。" gain,
                    (fun (r: Resources) -> { r with food = r.food + gain }), 5
                | _ ->
                    let gain = rnd.Next(2, 4)
                    1, sprintf "你收集融雪，净水 +%d。" gain,
                    (fun (r: Resources) -> { r with water = r.water + gain }), 4
        state <-
            addLog "good" gainLog
                { state with res = resourceChange state.res }
            |> spendEnergy energyCost
            |> advance hours
        render state

let private onLand () =
    if not state.landed then
        state <- addLog "time" "你落地了。一座木屋在雪原上成形——这是你唯一的庇护所。" { state with landed = true }
        render state

let private callbacks =
    createObj [
        "onAction" ==> System.Func<string, string, string, string, unit>(fun verb _ label tool -> handleWorldAction verb label tool)
        "onGatherStart" ==> System.Func<string, string, string, unit>(fun verb label tool ->
            el("gatherName").textContent <-
                match tool with
                | "axe" -> sprintf "用斧头砍伐 %s" label
                | "pickaxe" -> sprintf "用镐子开凿 %s" label
                | "spear" -> sprintf "持长矛狩猎 %s" label
                | _ -> sprintf "%s %s" verb label
            el("gatherWrap").className <- "gather-wrap show")
        "onGatherProgress" ==> System.Func<float, unit>(fun p ->
            let pct = int (p * 100.0)
            el("gatherPct").textContent <- sprintf "%d%%" pct
            el("gatherFill").setAttribute("style", sprintf "width:%d%%" pct)
            if p >= 1.0 then el("gatherWrap").className <- "gather-wrap")
        "onGatherEnd" ==> System.Func<unit, unit>(fun () ->
            el("gatherWrap").className <- "gather-wrap")
        "onPrompt" ==> System.Func<string, unit>(fun text ->
            let p = el "prompt"
            p.textContent <- text
            p.className <- if String.IsNullOrEmpty text then "prompt" else "prompt show")
        "onTool" ==> System.Func<string, unit>(fun tool ->
            el("heldTool").textContent <-
                match tool with
                | "axe" -> "斧头"
                | "pickaxe" -> "镐子"
                | "spear" -> "长矛"
                | _ -> "空手")
        "onLand" ==> System.Func<unit, unit>(fun () -> onLand ())
    ]

// ---------- 启动 ----------

let private noScene =
    { new IScene with
        member _.sync _ = ()
        member _.reset () = () }

try
    scene <- createGameScene (el "game", callbacks) :?> IScene
with _ ->
    scene <- noScene
    state <-
        addLog "bad" "当前环境不支持 WebGL，已切换到 2D 面板模式；请用支持 WebGL 的浏览器体验 3D。"
            { state with landed = true }


doc.addEventListener(
    "click",
    System.Func<obj, unit>(fun ev ->
        let event = ev :?> IEvent
        let button = event.target.closest "[data-action]"
        if not (isNull button) then
            match tryAction (button.getAttribute "data-action") with
            | Some action ->
                state <- applyAction action state
                render state
            | None -> ())
)

render state
