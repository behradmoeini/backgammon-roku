' Takhte Nard: the game scene. You play White (bone checkers, home bottom right) against the computer (ebony).
'
' Phases: menu, help, opening (each throws one die), roll (your turn, waiting for OK), rolling (dice in the air),
' move (choosing a checker, then where it goes), anim (a checker flying), ai (the computer's turn), over (the
' end-of-game screen), ad (an ad break between games).
'
' Every move is checked by source/Engine.brs (the same rules the computer and the tests use).

' ---------------------------------------------------------------------------------------------------------
' layout (screen pixels)
function PointX(i as integer) as integer
    if i <= 6
        return 1575 - (i - 1) * 110
    else if i <= 12
        return 795 - (i - 7) * 110
    else if i <= 18
        return 245 + (i - 13) * 110
    end if
    return 1025 + (i - 19) * 110
end function

' The centre of the k-th checker (0 = the one on the board) of n on a point, the bar (25) or the tray (0).
function CheckerXY(point as integer, k as integer, n as integer, side as string) as object
    if point = 25
        stp = 62
        if n > 1 and (n - 1) * stp > 200
            stp = 200 / (n - 1)
        end if
        if side = "w"
            return [910, 660 + k * stp]
        end if
        return [910, 460 - k * stp]
    end if
    if point = 0
        if side = "w"
            return [1690, 941 - k * 19]
        end if
        return [1690, 167 + k * 19]
    end if
    stp = 90
    if n > 1 and (n - 1) * 90 > 290
        stp = 290 / (n - 1)
    end if
    if point <= 12
        return [PointX(point), 970 - 47 - k * stp]
    end if
    return [PointX(point), 150 + 47 + k * stp]
end function

' ---------------------------------------------------------------------------------------------------------
sub init()
    m.top.backgroundColor = "#040A1F"
    m.top.backgroundUri = ""
    m.reg = CreateObject("roRegistrySection", "nard")
    m.level = RegInt("level", 1)
    m.musicOn = RegInt("music", 1) = 1
    ' 2026-12-07 (owner): the game asks for the language first, so English speakers can play too.
    m.lang = ""
    if m.reg.Exists("lang")
        m.lang = m.reg.Read("lang")
    end if
    m.scoreYou = RegInt("scoreYou", 0)
    m.scoreCpu = RegInt("scoreCpu", 0)

    for each id in ["titleSmall", "titleBig", "helpTitle", "board", "youName", "youPips", "youScore", "cpuName", "cpuPips", "cpuScore", "statusFa", "statusEn", "calloutText", "callout", "focusRing", "thinking", "youTurn", "cpuTurn", "menu", "menuButtons", "menuFooter", "help", "helpLines", "result", "resultFa", "resultEn", "resultPoints", "resultScore", "resultNext", "confetti", "adView", "glows", "checkers", "targets", "diceLayer", "pulse", "spin", "menuSpin", "resultSpin", "moveAnim", "moveInterp", "calloutAnim", "confettiAnim", "rollTimer", "aiStepTimer", "endTurnTimer", "passTimer", "sDice", "sClack", "sHit", "sTick", "sWin", "sLose", "music", "ai"]
        m[id] = m.top.FindNode(id)
    end for

    BuildBoardNodes()
    m.rollTimer.ObserveField("fire", "OnRollTick")
    m.aiStepTimer.ObserveField("fire", "OnAiStep")
    m.endTurnTimer.ObserveField("fire", "OnEndTurn")
    m.passTimer.ObserveField("fire", "OnPass")
    m.moveAnim.ObserveField("state", "OnMoveAnim")
    m.ai.ObserveField("path", "OnAiPath")

    m.music.content = CreateObject("roSGNode", "ContentNode")
    m.music.content.url = "pkg:/sounds/music.m4a"
    m.music.loop = true

    m.s = Bg_NewState()
    m.phase = "menu"
    m.dice = []
    m.left = []
    m.history = []
    Render()
    ApplyLang()
    if m.lang = ""
        ShowLangPicker()
    else if SavedGame() <> invalid
        ShowResumePrompt()
    else
        ShowMenu()
    end if
    m.pulse.control = "start"
    m.top.SetFocus(true)
end sub

function RegInt(key as string, def as integer) as integer
    if m.reg.Exists(key)
        return m.reg.Read(key).ToInt()
    end if
    return def
end function

sub RegWrite(key as string, value as dynamic)
    m.reg.Write(key, value.ToStr())
    m.reg.Flush()
end sub

' The checkers (15 a side), the tray slivers, the flying checker, the point glows and the target marks.
sub BuildBoardNodes()
    m.wPosters = []
    m.bPosters = []
    m.wOff = []
    m.bOff = []
    for i = 0 to 14
        m.wPosters.Push(NewPoster(m.checkers, "pkg:/images/checker_w.png", 100, 100))
        m.bPosters.Push(NewPoster(m.checkers, "pkg:/images/checker_b.png", 100, 100))
        m.wOff.Push(NewPoster(m.checkers, "pkg:/images/off_w.png", 76, 18))
        m.bOff.Push(NewPoster(m.checkers, "pkg:/images/off_b.png", 76, 18))
    end for
    for each p in m.wPosters
        p.scaleRotateCenter = [50, 50]
    end for
    for each p in m.bPosters
        p.scaleRotateCenter = [50, 50]
    end for
    m.flyer = NewPoster(m.checkers, "pkg:/images/checker_w.png", 100, 100)
    m.flyer.id = "flyer"
    m.flyer.scaleRotateCenter = [50, 50]
    m.flyer.visible = false

    m.glowNodes = [invalid]
    for i = 1 to 24
        if i <= 12
            g = NewPoster(m.glows, "pkg:/images/glow_up.png", 110, 380)
            g.translation = [PointX(i) - 55, 590]
        else
            g = NewPoster(m.glows, "pkg:/images/glow_down.png", 110, 380)
            g.translation = [PointX(i) - 55, 150]
        end if
        g.visible = false
        m.glowNodes.Push(g)
    end for
    m.barGlow = NewPoster(m.glows, "pkg:/images/glow_tray.png", 100, 380)
    m.barGlow.translation = [860, 580]
    m.barGlow.visible = false
    m.trayGlow = NewPoster(m.glows, "pkg:/images/glow_tray.png", 80, 400)
    m.trayGlow.translation = [1650, 568]
    m.trayGlow.visible = false

    m.targetNodes = []
    for i = 0 to 7
        t = NewPoster(m.targets, "pkg:/images/target.png", 100, 100)
        t.scaleRotateCenter = [50, 50]
        t.visible = false
        m.targetNodes.Push(t)
    end for

    m.diceNodes = []
    for i = 0 to 3
        d = NewPoster(m.diceLayer, "pkg:/images/dice1.png", 96, 96)
        d.scaleRotateCenter = [48, 48]
        d.visible = false
        m.diceNodes.Push(d)
    end for
end sub

function NewPoster(parent as object, uri as string, w as integer, h as integer) as object
    p = parent.CreateChild("Poster")
    p.uri = uri
    p.width = w
    p.height = h
    p.loadDisplayMode = "noScale"
    return p
end function

' ---------------------------------------------------------------------------------------------------------
' drawing the position

sub Render()
    m.at = { w: {}, b: {} } ' point -> posters on it, bottom to top
    wi = 0
    bi = 0
    for i = 1 to 24
        n = m.s.p[i]
        if n > 0
            for k = 0 to n - 1
                PlaceChecker(m.wPosters[wi], i, k, n, "w")
                wi = wi + 1
            end for
        else if n < 0
            for k = 0 to -n - 1
                PlaceChecker(m.bPosters[bi], i, k, -n, "b")
                bi = bi + 1
            end for
        end if
    end for
    for k = 0 to m.s.barW - 1
        PlaceChecker(m.wPosters[wi], 25, k, m.s.barW, "w")
        wi = wi + 1
    end for
    for k = 0 to m.s.barB - 1
        PlaceChecker(m.bPosters[bi], 25, k, m.s.barB, "b")
        bi = bi + 1
    end for
    while wi < 15
        m.wPosters[wi].visible = false
        wi = wi + 1
    end while
    while bi < 15
        m.bPosters[bi].visible = false
        bi = bi + 1
    end while
    for k = 0 to 14
        PlaceOff(m.wOff[k], k, k < m.s.offW, "w")
        PlaceOff(m.bOff[k], k, k < m.s.offB, "b")
    end for
    UpdatePips()
end sub

sub PlaceChecker(p as object, point as integer, k as integer, n as integer, side as string)
    xy = CheckerXY(point, k, n, side)
    p.translation = [xy[0] - 50, xy[1] - 50]
    p.visible = true
    p.scale = [1, 1]
    key = point.ToStr()
    if not m.at[side].DoesExist(key)
        m.at[side][key] = []
    end if
    m.at[side][key].Push(p)
end sub

sub PlaceOff(p as object, k as integer, shown as boolean, side as string)
    p.visible = shown
    if shown
        xy = CheckerXY(0, k, 15, side)
        p.translation = [xy[0] - 38, xy[1] - 9]
    end if
end sub

' the top checker of a side on a point, or invalid
function TopPoster(side as string, point as integer) as object
    a = m.at[side][point.ToStr()]
    if a = invalid or a.Count() = 0
        return invalid
    end if
    return a[a.Count() - 1]
end function

' The text in the chosen language: Persian (shaped for display) or English.
function L(txtFa as string, txtEn as string) as string
    if m.lang = "en"
        return txtEn
    end if
    return Fa(txtFa)
end function

' A number in the chosen language's digits.
function Num(n as dynamic) as string
    if m.lang = "en"
        return n.ToStr()
    end if
    return Fa_digits(n)
end function

' Redraws everything that carries words after the language is chosen or changed.
sub ApplyLang()
    ' the title art and the board's point numbers follow the language; before one is chosen the title shows both
    if m.lang = "en"
        m.titleSmall.uri = "pkg:/images/title_small_en.png"
        m.helpTitle.uri = "pkg:/images/title_small_en.png"
        m.titleBig.uri = "pkg:/images/title_big_en.png"
        m.board.uri = "pkg:/images/board_en.jpg"
    else if m.lang = "fa"
        m.titleSmall.uri = "pkg:/images/title_small_fa.png"
        m.helpTitle.uri = "pkg:/images/title_small_fa.png"
        m.titleBig.uri = "pkg:/images/title_big_fa.png"
        m.board.uri = "pkg:/images/board.jpg"
    else
        m.titleBig.uri = "pkg:/images/title_big.png"
    end if
    m.youName.text = L("شما", "You")
    m.cpuName.text = L("رایانه", "Computer")
    align = "right"
    if m.lang = "en"
        align = "left"
    end if
    m.youName.horizAlign = align
    m.youPips.horizAlign = align
    m.cpuName.horizAlign = align
    m.cpuPips.horizAlign = align
    ' one line in the status bar, filling it
    m.statusFa.translation = [70, 0]
    m.statusFa.height = 72
    m.statusEn.visible = false
    if m.lastStatus <> invalid
        SetStatus(m.lastStatus[0], m.lastStatus[1])
    end if
    UpdatePips()
    UpdateScores()
end sub

sub UpdatePips()
    m.youPips.text = L(Fa_digits(Bg_PipCount(Bg_View(m.s, "w"))) + " خانه", Bg_PipCount(Bg_View(m.s, "w")).ToStr() + " pips")
    m.cpuPips.text = L(Fa_digits(Bg_PipCount(Bg_View(m.s, "b"))) + " خانه", Bg_PipCount(Bg_View(m.s, "b")).ToStr() + " pips")
end sub

sub UpdateScores()
    m.youScore.text = Num(m.scoreYou)
    m.cpuScore.text = Num(m.scoreCpu)
end sub

sub SetStatus(txtFa as string, txtEn as string)
    m.lastStatus = [txtFa, txtEn]
    m.statusFa.text = L(txtFa, txtEn)
    m.statusEn.text = ""
end sub

sub SetTurnGlow(side as string)
    if side = "w"
        m.youTurn.opacity = 1
        m.cpuTurn.opacity = 0
    else if side = "b"
        m.youTurn.opacity = 0
        m.cpuTurn.opacity = 1
    else
        m.youTurn.opacity = 0
        m.cpuTurn.opacity = 0
    end if
end sub

sub Play(sound as object)
    sound.control = "stop"
    sound.control = "play"
end sub

' ---------------------------------------------------------------------------------------------------------
' dice

' The dice for `side` (w on the right half, b on the left half); dim the ones already used.
sub ShowDice(side as string, dice as object, used as object)
    for each d in m.diceNodes
        d.visible = false
        d.rotation = 0
    end for
    if dice.Count() = 0
        return
    end if
    cxh = 1300
    if side = "b"
        cxh = 520
    end if
    faces = dice
    if dice.Count() = 2 and dice[0] = dice[1]
        faces = [dice[0], dice[0], dice[0], dice[0]]
    end if
    n = faces.Count()
    gap = 140
    sc = 1.0
    if n = 4
        gap = 92
        sc = 0.82
    end if
    x0 = cxh - (n - 1) * gap / 2
    usedLeft = []
    usedLeft.Append(used)
    for i = 0 to n - 1
        d = m.diceNodes[i]
        d.uri = "pkg:/images/dice" + faces[i].ToStr() + ".png"
        d.translation = [x0 + i * gap - 48, 512]
        d.scale = [sc, sc]
        d.visible = true
        d.opacity = 1
    end for
    ' the used dice: grey out as many of each value as have been played
    for each u in used
        for i = 0 to n - 1
            if faces[i] = u and m.diceNodes[i].opacity = 1
                m.diceNodes[i].opacity = 0.32
                exit for
            end if
        end for
    end for
end sub

' The dice still to play are m.left; the rolled pair is m.dice.
function UsedDice() as object
    full = Bg_DiceFor(m.dice[0], m.dice[1])
    used = []
    rest = []
    rest.Append(m.left)
    for each d in full
        found = false
        for i = 0 to rest.Count() - 1
            if rest[i] = d
                rest.Delete(i)
                found = true
                exit for
            end if
        end for
        if not found
            used.Push(d)
        end if
    end for
    return used
end function

sub StartRoll(side as string)
    m.rollSide = side
    m.rollTicks = 0
    m.phase = "rolling"
    m.dice = [Rnd(6), Rnd(6)]
    Play(m.sDice)
    m.rollTimer.control = "start"
end sub

sub OnRollTick()
    m.rollTicks = m.rollTicks + 1
    cxh = 1300
    if m.rollSide = "b"
        cxh = 520
    end if
    if m.rollSide = "open"
        ' the opening throw: one die each, yours on the right, the computer's on the left
        for i = 0 to 1
            d = m.diceNodes[i]
            d.visible = true
            d.opacity = 1
            d.scale = [1, 1]
            d.uri = "pkg:/images/dice" + Rnd(6).ToStr() + ".png"
            d.rotation = (Rnd(0) - 0.5) * 1.2
        end for
        m.diceNodes[0].translation = [1300 - 48 + Rnd(16) - 8, 512 + Rnd(16) - 8]
        m.diceNodes[1].translation = [520 - 48 + Rnd(16) - 8, 512 + Rnd(16) - 8]
        m.diceNodes[2].visible = false
        m.diceNodes[3].visible = false
    else
        for i = 0 to 1
            d = m.diceNodes[i]
            d.visible = true
            d.opacity = 1
            d.scale = [1, 1]
            d.uri = "pkg:/images/dice" + Rnd(6).ToStr() + ".png"
            d.rotation = (Rnd(0) - 0.5) * 1.4
            d.translation = [cxh - 70 + i * 140 - 48 + Rnd(20) - 10, 512 + Rnd(24) - 12]
        end for
        m.diceNodes[2].visible = false
        m.diceNodes[3].visible = false
    end if
    if m.rollTicks >= 11
        m.rollTimer.control = "stop"
        OnRollDone()
    end if
end sub

sub OnRollDone()
    if m.rollSide = "open"
        OnOpeningRolled()
        return
    end if
    m.left = Bg_DiceFor(m.dice[0], m.dice[1])
    ShowDice(m.rollSide, m.dice, [])
    ShowCallout(RollName(m.dice[0], m.dice[1]), m.rollSide)
    if m.rollSide = "w"
        BeginHumanMoves()
    else
        m.ai.board = m.s
        m.ai.dice = m.left
        m.ai.level = m.level
        m.ai.control = "RUN"
    end if
end sub

' The Persian name of a roll, as players call it: «شش و بش», «جفت سه».
function RollName(a as integer, b as integer) as string
    names = ["", "یک", "دو", "سه", "چهار", "بش", "شش"]
    namesEn = ["", "One", "Two", "Three", "Four", "Five", "Six"]
    pluralEn = ["", "ones", "twos", "threes", "fours", "fives", "sixes"]
    if a = b
        return L("جفت " + names[a], "Double " + pluralEn[a])
    end if
    hi = a
    lo = b
    if b > a
        hi = b
        lo = a
    end if
    return L(names[hi] + " و " + names[lo], namesEn[hi] + "-" + LCase(namesEn[lo]))
end function

sub ShowCallout(text as string, side as string)
    m.calloutText.text = text
    x = 1300
    if side = "b"
        x = 520
    else if side = "open"
        x = 910
    end if
    co = m.top.FindNode("callout")
    co.translation = [x - 210, 395]
    co.scaleRotateCenter = [210, 45]
    m.calloutAnim.control = "stop"
    m.calloutAnim.control = "start"
end sub

' ---------------------------------------------------------------------------------------------------------
' starting a game

sub NewGame()
    m.s = Bg_NewState()
    m.history = []
    m.dice = []
    m.left = []
    m.reg.Delete("game")
    m.reg.Flush()
    Render()
    ClearMarks()
    ShowDice("w", [], [])
    HideOverlays()
    m.phase = "opening"
    SetTurnGlow("")
    SetStatus("برای پرتاب تاس آغاز بازی OK را بزنید", "Press OK to throw for who starts")
end sub

sub OnOpeningRolled()
    a = m.dice[0] ' yours
    b = m.dice[1] ' the computer's
    m.diceNodes[0].uri = "pkg:/images/dice" + a.ToStr() + ".png"
    m.diceNodes[1].uri = "pkg:/images/dice" + b.ToStr() + ".png"
    m.diceNodes[0].rotation = 0
    m.diceNodes[1].rotation = 0
    m.diceNodes[0].translation = [1300 - 48, 512]
    m.diceNodes[1].translation = [520 - 48, 512]
    if a = b
        m.phase = "opening"
        ShowCallout(L("مساوی!", "A tie!"), "open")
        SetStatus("مساوی شد، دوباره OK را بزنید", "A tie: press OK to throw again")
        return
    end if
    if a > b
        m.dice = [a, b]
        m.left = Bg_DiceFor(a, b)
        ShowCallout(L("شما شروع می‌کنید", "You start"), "open")
        ShowDice("w", m.dice, [])
        BeginHumanMoves()
    else
        m.dice = [a, b]
        m.left = Bg_DiceFor(a, b)
        ShowCallout(L("رایانه شروع می‌کند", "The computer starts"), "open")
        SetStatus("رایانه شروع می‌کند…", "The computer starts…")
        SaveGame("b")
        ShowDice("b", m.dice, [])
        SetTurnGlow("b")
        m.phase = "ai"
        ThinkingOn()
        m.ai.board = m.s
        m.ai.dice = m.left
        m.ai.level = m.level
        m.ai.control = "RUN"
    end if
end sub

' ---------------------------------------------------------------------------------------------------------
' your turn

sub BeginHumanRoll()
    m.phase = "roll"
    m.history = []
    ClearMarks()
    SetTurnGlow("w")
    ShowDice("w", [], [])
    SaveGame()
    SetStatus("نوبت شماست — برای ریختن تاس OK را بزنید", "Your turn — press OK to roll")
end sub

sub BeginHumanMoves()
    SetTurnGlow("w")
    SaveGame("w", m.dice)
    m.turnStart = Bg_CopyState(m.s)
    m.history = []
    NextHumanStage()
end sub

' After a roll or a move: choose the next checker, or end the turn when no move is left.
sub NextHumanStage()
    m.legal = Bg_LegalSteps(Bg_View(m.s, "w"), m.left)
    ShowDice("w", m.dice, UsedDice())
    if m.legal.Count() = 0
        ClearMarks()
        if m.history.Count() = 0
            m.phase = "pass"
            SetStatus("با این تاس حرکتی ممکن نیست", "No legal move with this roll")
            m.passTimer.control = "start"
        else
            m.phase = "endwait"
            SetStatus("حرکت شما تمام شد — Back برای برگرداندن", "Move done — Back to take it back")
            m.endTurnTimer.control = "start"
        end if
        return
    end if
    m.phase = "move"
    m.stage = "src"
    m.sel = -1
    sources = {}
    m.cands = []
    for each st in m.legal
        k = st.from.ToStr()
        if not sources.DoesExist(k)
            sources[k] = true
            m.cands.Push({ point: st.from })
        end if
    end for
    for each c in m.cands
        c.xy = SourceXY(c.point)
    end for
    if m.cands.Count() = 1 and m.cands[0].point = 25
        ' a hit checker must come in first: pick it straight away
        m.sel = 25
        BeginTargets()
        return
    end if
    ' focus the candidate closest to the last one used, else the rearmost
    m.ci = 0
    if m.lastFocus <> invalid
        best = 1.0e9
        for i = 0 to m.cands.Count() - 1
            dx = m.cands[i].xy[0] - m.lastFocus[0]
            dy = m.cands[i].xy[1] - m.lastFocus[1]
            d = dx * dx + dy * dy
            if d < best
                best = d
                m.ci = i
            end if
        end for
    end if
    if m.s.barW > 0
        SetStatus("اول مهرهٔ زده‌شده را وارد کنید", "Bring your hit checker back in first")
    else
        SetStatus("مهره‌ای را انتخاب کنید و OK بزنید", "Choose a checker with the arrows, then press OK")
    end if
    DrawMarks()
end sub

function SourceXY(point as integer) as object
    a = m.at.w[point.ToStr()]
    n = 1
    if a <> invalid
        n = a.Count()
    end if
    return CheckerXY(point, n - 1, n, "w")
end function

' Where the selected checker can go: one die, or several dice by the same checker (a combined move).
sub BeginTargets()
    m.stage = "dst"
    m.cands = []
    seen = {}
    v = Bg_View(m.s, "w")
    ' breadth first over the dice: each target keeps the shortest path to it
    ' smaller dice first, so a checker that either die could bear off uses the smaller one
    dice = []
    dice.Append(m.left)
    dice.Sort()
    frontier = [{ v: v, left: dice, path: [], at: m.sel }]
    while frontier.Count() > 0
        nextF = []
        for each f in frontier
            for each st in Bg_LegalSteps(f.v, f.left)
                if st.from = f.at
                    k = st.to.ToStr()
                    np = []
                    np.Append(f.path)
                    np.Push(st)
                    if not seen.DoesExist(k)
                        seen[k] = true
                        m.cands.Push({ point: st.to, path: np })
                        if st.to <> 0
                            nextF.Push({ v: Bg_Apply(f.v, st.from, st.to), left: Bg_RemoveDie(f.left, st.die), path: np, at: st.to })
                        end if
                    end if
                end if
            end for
        end for
        frontier = nextF
    end while
    for each c in m.cands
        c.xy = LandingXY(c.point)
    end for
    ' focus the nearest single-die target first
    m.ci = 0
    SetStatus("جای مهره را انتخاب کنید — Back برای انتخاب دوباره", "Choose where it goes, then OK — Back to pick another")
    DrawMarks()
end sub

function LandingXY(point as integer) as object
    if point = 0
        return [1690, 760]
    end if
    a = m.at.w[point.ToStr()]
    n = 0
    if a <> invalid
        n = a.Count()
    end if
    return CheckerXY(point, n, n + 1, "w")
end function

' The glows: every candidate softly, the focused one brightly with a pulsing ring.
sub DrawMarks()
    ClearMarks()
    if m.phase <> "move"
        return
    end if
    if m.stage = "src"
        for i = 0 to m.cands.Count() - 1
            pt = m.cands[i].point
            g = GlowFor(pt)
            if g <> invalid
                g.visible = true
                if i = m.ci
                    g.opacity = 0.75
                else
                    g.opacity = 0.22
                end if
            end if
        end for
        c = m.cands[m.ci]
        m.focusRing.translation = [c.xy[0] - 65, c.xy[1] - 65]
        m.focusRing.visible = true
        top = TopPoster("w", c.point)
        if top <> invalid
            top.scale = [1.1, 1.1]
        end if
    else
        ' the chosen checker stays lifted and ringed
        top = TopPoster("w", m.sel)
        if top <> invalid
            top.scale = [1.1, 1.1]
            xy = SourceXY(m.sel)
            m.focusRing.translation = [xy[0] - 65, xy[1] - 65]
            m.focusRing.visible = true
        end if
        for i = 0 to m.cands.Count() - 1
            c = m.cands[i]
            t = m.targetNodes[i]
            t.visible = true
            t.translation = [c.xy[0] - 50, c.xy[1] - 50]
            if i = m.ci
                t.scale = [1.3, 1.3]
                t.opacity = 1
                g = GlowFor(c.point)
                if g <> invalid
                    g.visible = true
                    g.opacity = 0.6
                end if
            else
                t.scale = [0.85, 0.85]
                t.opacity = 0.5
            end if
        end for
    end if
end sub

function GlowFor(point as integer) as object
    if point = 0
        return m.trayGlow
    else if point = 25
        return m.barGlow
    end if
    return m.glowNodes[point]
end function

sub ClearMarks()
    for i = 1 to 24
        m.glowNodes[i].visible = false
    end for
    m.barGlow.visible = false
    m.trayGlow.visible = false
    for each t in m.targetNodes
        t.visible = false
    end for
    m.focusRing.visible = false
    for each p in m.wPosters
        p.scale = [1, 1]
    end for
end sub

' Arrow keys move between candidates by where they are on the screen.
sub MoveFocus(key as string)
    if m.cands.Count() = 0
        return
    end if
    cur = m.cands[m.ci].xy
    best = -1
    bestScore = 1.0e9
    for i = 0 to m.cands.Count() - 1
        if i <> m.ci
            xy = m.cands[i].xy
            dx = xy[0] - cur[0]
            dy = xy[1] - cur[1]
            ok = false
            if key = "left"
                ok = dx < -10
            else if key = "right"
                ok = dx > 10
            else if key = "up"
                ok = dy < -60
            else if key = "down"
                ok = dy > 60
            end if
            if ok
                if key = "left" or key = "right"
                    score = Abs(dx) + Abs(dy) * 3
                else
                    score = Abs(dy) + Abs(dx) * 1.5
                end if
                if score < bestScore
                    bestScore = score
                    best = i
                end if
            end if
        end if
    end for
    if best >= 0
        m.ci = best
        Play(m.sTick)
        DrawMarks()
    end if
end sub

sub OnOkMove()
    c = m.cands[m.ci]
    if m.stage = "src"
        m.sel = c.point
        m.lastFocus = c.xy
        BeginTargets()
        return
    end if
    ' play the chosen path, step by step
    m.history.Push({ s: Bg_CopyState(m.s), left: m.left })
    ClearMarks()
    m.queue = []
    m.queue.Append(c.path)
    m.queueSide = "w"
    m.lastFocus = c.xy
    m.phase = "anim"
    PlayNextQueued()
end sub

sub OnBackMove()
    if m.stage = "dst" and not (m.s.barW > 0)
        NextHumanStage()
        return
    end if
    if m.history.Count() > 0
        UndoStep()
        return
    end if
    ShowMenu()
end sub

sub UndoStep()
    m.endTurnTimer.control = "stop"
    h = m.history.Pop()
    m.s = h.s
    m.left = h.left
    Render()
    Play(m.sTick)
    NextHumanStage()
end sub

sub OnEndTurn()
    if m.phase <> "endwait"
        return
    end if
    if CheckGameOver()
        return
    end if
    BeginAiTurn()
end sub

sub OnPass()
    if m.phase = "pass"
        BeginAiTurn()
    else if m.phase = "aipass"
        BeginHumanRoll()
    end if
end sub

' ---------------------------------------------------------------------------------------------------------
' moving a checker (yours or the computer's), with the flight animation

sub PlayNextQueued()
    if m.queue.Count() = 0
        OnQueueDone()
        return
    end if
    st = m.queue.Shift()
    side = m.queueSide
    ' the step in board points
    from = Bg_BoardPoint(st.from, side)
    dest = Bg_BoardPoint(st.to, side)
    m.flyStep = st
    m.flyFromXY = invalid
    top = TopPoster(side, from)
    if top = invalid
        ApplyQueued()
        return
    end if
    startXY = [top.translation[0], top.translation[1]]
    top.visible = false
    ' where it lands: on top of what is there now (an opposing blot is about to be hit, so it lands on the point)
    if dest = 0
        cnt = m.s.offW
        if side = "b"
            cnt = m.s.offB
        end if
        endXY = CheckerXY(0, cnt, 15, side)
    else
        a = m.at[side][dest.ToStr()]
        n = 0
        if a <> invalid
            n = a.Count()
        end if
        endXY = CheckerXY(dest, n, n + 1, side)
    end if
    endT = [endXY[0] - 50, endXY[1] - 50]
    midT = [(startXY[0] + endT[0]) / 2, (startXY[1] + endT[1]) / 2 - 40]
    if side = "w"
        m.flyer.uri = "pkg:/images/checker_w.png"
    else
        m.flyer.uri = "pkg:/images/checker_b.png"
    end if
    m.flyer.translation = startXY
    m.flyer.visible = true
    m.moveInterp.keyValue = [startXY, midT, endT]
    m.moveAnim.control = "start"
end sub

sub OnMoveAnim()
    if m.moveAnim.state = "stopped" and m.flyer.visible
        m.flyer.visible = false
        ApplyQueued()
    end if
end sub

sub ApplyQueued()
    st = m.flyStep
    side = m.queueSide
    v = Bg_View(m.s, side)
    hitBefore = v.oppBar
    v = Bg_Apply(v, st.from, st.to)
    m.s = Bg_FromView(v, side)
    if side = "w"
        m.left = Bg_RemoveDie(m.left, st.die)
    else
        m.aiLeft = Bg_RemoveDie(m.aiLeft, st.die)
    end if
    Render()
    if v.oppBar > hitBefore
        Play(m.sHit)
    else
        Play(m.sClack)
    end if
    if side = "w"
        ShowDice("w", m.dice, UsedDice())
        PlayNextQueued()
    else
        ShowDice("b", m.dice, AiUsed())
        m.aiStepTimer.control = "start" ' a breath between the computer's steps
    end if
end sub

sub OnQueueDone()
    if m.queueSide = "w"
        if Bg_Result(m.s) <> invalid
            CheckGameOver()
            return
        end if
        NextHumanStage()
    else
        if CheckGameOver()
            return
        end if
        BeginHumanRoll()
    end if
end sub

' ---------------------------------------------------------------------------------------------------------
' the computer's turn

sub BeginAiTurn()
    SaveGame("b")
    ClearMarks()
    SetTurnGlow("b")
    ThinkingOn()
    SetStatus("نوبت رایانه…", "The computer's turn…")
    m.phase = "ai"
    StartRoll("b")
end sub

sub ThinkingOn()
    m.thinking.opacity = 1
    m.spin.control = "start"
end sub

sub ThinkingOff()
    m.thinking.opacity = 0
    m.spin.control = "stop"
end sub

sub OnAiPath()
    if m.phase <> "ai" and m.phase <> "rolling"
        return
    end if
    path = m.ai.path
    ThinkingOff()
    m.aiLeft = []
    m.aiLeft.Append(m.left)
    if path = invalid or path.Count() = 0
        m.phase = "aipass"
        SetStatus("رایانه حرکتی ندارد", "The computer has no legal move")
        m.passTimer.control = "start"
        return
    end if
    SetStatus("رایانه بازی می‌کند…", "The computer is moving…")
    m.queue = []
    m.queue.Append(path)
    m.queueSide = "b"
    m.phase = "anim"
    m.aiStepTimer.control = "start"
end sub

sub OnAiStep()
    if m.queueSide = "b" and m.phase = "anim"
        PlayNextQueued()
    end if
end sub

function AiUsed() as object
    saved = m.left
    m.left = m.aiLeft
    u = UsedDice()
    m.left = saved
    return u
end function

' ---------------------------------------------------------------------------------------------------------
' the end of a game

function CheckGameOver() as boolean
    r = Bg_Result(m.s)
    if r = invalid
        return false
    end if
    m.phase = "over"
    ClearMarks()
    ShowDice("w", [], [])
    SetTurnGlow("")
    ThinkingOff()
    m.reg.Delete("game")
    if r.winner = "w"
        m.scoreYou = m.scoreYou + r.points
        RegWrite("scoreYou", m.scoreYou)
        m.resultFa.text = L("بردید!", "You win!")
        m.resultEn.text = ""
        Play(m.sWin)
        StartConfetti()
    else
        m.scoreCpu = m.scoreCpu + r.points
        RegWrite("scoreCpu", m.scoreCpu)
        m.resultFa.text = L("رایانه برد", "The computer wins")
        m.resultEn.text = ""
        Play(m.sLose)
    end if
    kind = "برد ساده — ۱ امتیاز"
    kindEn = "Single game: 1 point"
    if r.points = 2
        kind = "مارس! — ۲ امتیاز"
        kindEn = "Gammon! 2 points"
    else if r.points = 3
        kind = "مارس سه‌برابر! — ۳ امتیاز"
        kindEn = "Backgammon! 3 points"
    end if
    m.resultPoints.text = L(kind, kindEn)
    m.resultScore.text = L("شما " + Fa_digits(m.scoreYou) + "   —   " + Fa_digits(m.scoreCpu) + " رایانه", "You " + m.scoreYou.ToStr() + "   —   " + m.scoreCpu.ToStr() + " Computer")
    m.resultNext.text = L("OK: بازی بعد", "OK: next game")
    UpdateScores()
    m.result.visible = true
    m.resultSpin.control = "start"
    SetStatus("برای بازی بعد OK را بزنید", "Press OK for the next game")
    return true
end function

' Gold stars and pomegranate petals falling over the board.
sub StartConfetti()
    m.confetti.RemoveChildrenIndex(m.confetti.GetChildCount(), 0)
    m.confettiAnim.RemoveChildrenIndex(m.confettiAnim.GetChildCount(), 0)
    uris = ["pkg:/images/star_gold.png", "pkg:/images/star_turq.png", "pkg:/images/petal.png"]
    for i = 0 to 39
        p = m.confetti.CreateChild("Poster")
        p.id = "cf" + i.ToStr()
        p.uri = uris[i mod 3]
        p.scaleRotateCenter = [20, 20]
        x = Rnd(1880)
        y0 = -60 - Rnd(500)
        drift = Rnd(240) - 120
        t = m.confettiAnim.CreateChild("Vector2DFieldInterpolator")
        t.key = [0.0, 1.0]
        t.keyValue = [[x, y0], [x + drift, 1120 + Rnd(200)]]
        t.fieldToInterp = p.id + ".translation"
        r = m.confettiAnim.CreateChild("FloatFieldInterpolator")
        r.key = [0.0, 1.0]
        r.keyValue = [0.0, (Rnd(0) - 0.5) * 12]
        r.fieldToInterp = p.id + ".rotation"
        p.translation = [x, y0]
    end for
    m.confettiAnim.control = "stop"
    m.confettiAnim.control = "start"
end sub

sub AfterGameOver()
    m.result.visible = false
    m.resultSpin.control = "stop"
    m.confetti.RemoveChildrenIndex(m.confetti.GetChildCount(), 0)
    RunAdBreak()
end sub

' ---------------------------------------------------------------------------------------------------------
' an ad break between games (Roku's ad framework; Roku's test ad until an ad server is set in the dashboard)

sub RunAdBreak()
    m.phase = "ad"
    m.music.control = "pause"
    SetStatus("", "")
    m.adTask = CreateObject("roSGNode", "AdTask")
    m.adTask.view = m.adView
    m.adTask.request = { url: "", contentId: "nard-game", length: 600 }
    m.adTask.ObserveField("result", "OnAdDone")
    m.adTask.control = "RUN"
end sub

sub OnAdDone()
    m.adView.RemoveChildrenIndex(m.adView.GetChildCount(), 0)
    if m.musicOn
        m.music.control = "resume"
    end if
    m.top.SetFocus(true)
    NewGame()
end sub

' ---------------------------------------------------------------------------------------------------------
' saving and continuing

' 2026-12-08 (owner): the game is saved at every turn, with whose turn it is and the dice you are moving,
' so leaving the app and coming back picks up exactly there.
sub SaveGame(turn = "w" as string, dice = invalid as object)
    rec = { s: m.s, turn: turn }
    if dice <> invalid
        rec.dice = dice
    end if
    m.reg.Write("game", FormatJson(rec))
    m.reg.Flush()
end sub

' { s, turn, dice? } or invalid; an older save holds only the board
function SavedGame() as object
    if not m.reg.Exists("game")
        return invalid
    end if
    rec = ParseJson(m.reg.Read("game"))
    if rec = invalid
        return invalid
    end if
    if rec.s = invalid and rec.p <> invalid
        rec = { s: rec, turn: "w" }
    end if
    if rec.s = invalid or rec.s.p = invalid or rec.s.p.Count() <> 26
        return invalid
    end if
    if rec.turn = invalid
        rec.turn = "w"
    end if
    return rec
end function

sub ContinueSaved()
    rec = SavedGame()
    HideOverlays()
    if rec = invalid
        NewGame()
        return
    end if
    m.s = rec.s
    m.history = []
    Render()
    UpdatePips()
    if rec.turn = "b"
        BeginAiTurn()
    else if rec.dice <> invalid and rec.dice.Count() = 2
        m.dice = [rec.dice[0], rec.dice[1]]
        m.left = Bg_DiceFor(m.dice[0], m.dice[1])
        ShowDice("w", m.dice, [])
        BeginHumanMoves()
    else
        BeginHumanRoll()
    end if
end sub

' On launch with an unfinished game: continue it or start a new one.
sub ShowResumePrompt()
    m.prevPhase = "menu"
    m.phase = "menu"
    m.menu.visible = true
    m.menuSpin.control = "start"
    m.menuItems = ["continue", "new"]
    m.menuFocus = 0
    DrawMenu()
    m.menuFooter.text = L("یک بازی نیمه‌تمام دارید — ادامه می‌دهید یا بازی تازه؟", "You have an unfinished game. Continue it, or start a new one?")
    if m.musicOn and m.music.state <> "playing"
        m.music.control = "play"
    end if
end sub

' ---------------------------------------------------------------------------------------------------------
' menu and help

sub ShowMenu()
    m.prevPhase = m.phase
    m.phase = "menu"
    m.menu.visible = true
    m.menuSpin.control = "start"
    m.menuItems = []
    if m.prevPhase <> "menu" and m.prevPhase <> "over" and m.prevPhase <> "ad"
        m.menuItems.Push("resume")
    else if SavedGame() <> invalid
        m.menuItems.Push("continue")
    end if
    m.menuItems.Push("new")
    m.menuItems.Push("level")
    m.menuItems.Push("music")
    m.menuItems.Push("language")
    m.menuItems.Push("help")
    m.menuFocus = 0
    DrawMenu()
    m.menuFooter.text = L("امتیاز شما " + Fa_digits(m.scoreYou) + "  ·  رایانه " + Fa_digits(m.scoreCpu) + "      ·      Back: خروج", "Score: you " + m.scoreYou.ToStr() + "  ·  computer " + m.scoreCpu.ToStr() + "      ·      Back: exit")
    if m.musicOn and m.music.state <> "playing"
        m.music.control = "play"
    end if
end sub

sub DrawMenu()
    m.menuButtons.RemoveChildrenIndex(m.menuButtons.GetChildCount(), 0)
    levelsFa = ["آسان", "متوسط", "سخت"]
    levelsEn = ["Easy", "Normal", "Hard"]
    for i = 0 to m.menuItems.Count() - 1
        it = m.menuItems[i]
        txtFa = ""
        txtEn = ""
        if it = "resume"
            txtFa = "ادامهٔ بازی"
            txtEn = "Resume"
        else if it = "continue"
            txtFa = "ادامهٔ بازی قبلی"
            txtEn = "Continue last game"
        else if it = "new"
            txtFa = "بازی تازه"
            txtEn = "New game"
        else if it = "level"
            txtFa = "سطح: " + levelsFa[m.level]
            txtEn = "Level: " + levelsEn[m.level]
        else if it = "music"
            if m.musicOn
                txtFa = "موسیقی: روشن"
                txtEn = "Music: on"
            else
                txtFa = "موسیقی: خاموش"
                txtEn = "Music: off"
            end if
        else if it = "help"
            txtFa = "راهنمای بازی"
            txtEn = "How to play"
        else if it = "language"
            txtFa = "زبان: فارسی"
            txtEn = "Language: English"
        else if it = "pick_fa"
            txtFa = "فارسی"
            txtEn = Fa("فارسی")
        else if it = "pick_en"
            txtFa = "English"
            txtEn = "English"
        end if
        g = m.menuButtons.CreateChild("Group")
        g.translation = [0, i * 98]
        bg = g.CreateChild("Poster")
        bg.width = 560
        bg.height = 84
        focused = (i = m.menuFocus)
        if focused
            bg.uri = "pkg:/images/button_focus.png"
            g.scaleRotateCenter = [280, 42]
            g.scale = [1.06, 1.06]
        else
            bg.uri = "pkg:/images/button.png"
        end if
        lf = g.CreateChild("Label")
        if it = "pick_fa" or it = "pick_en"
            lf.text = txtEn ' each language names itself
        else
            lf.text = L(txtFa, txtEn)
        end if
        lf.width = 560
        lf.height = 84
        lf.horizAlign = "center"
        lf.vertAlign = "center"
        f1 = CreateObject("roSGNode", "Font")
        f1.uri = "pkg:/fonts/Vazirmatn-Bold.ttf"
        f1.size = 32
        lf.font = f1
        if focused
            lf.color = "#1A1206FF"
        else
            lf.color = "#F3D589FF"
        end if
    end for
end sub

sub MenuOk()
    it = m.menuItems[m.menuFocus]
    if it = "resume"
        HideOverlays()
        m.phase = m.prevPhase
        if m.phase = "move"
            DrawMarks()
        end if
    else if it = "continue"
        ContinueSaved()
    else if it = "new"
        HideOverlays()
        NewGame()
    else if it = "level"
        m.level = (m.level + 1) mod 3
        RegWrite("level", m.level)
        DrawMenu()
    else if it = "music"
        m.musicOn = not m.musicOn
        if m.musicOn
            RegWrite("music", 1)
            m.music.control = "play"
        else
            RegWrite("music", 0)
            m.music.control = "stop"
        end if
        DrawMenu()
    else if it = "help"
        ShowHelp()
    else if it = "language"
        if m.lang = "en"
            SetLang("fa")
        else
            SetLang("en")
        end if
        ShowMenuKeepPrev()
        m.menuFocus = m.menuItems.Count() - 2
        DrawMenu()
    else if it = "pick_fa" or it = "pick_en"
        if it = "pick_fa"
            SetLang("fa")
        else
            SetLang("en")
        end if
        m.phase = "menu"
        if SavedGame() <> invalid
            ShowResumePrompt()
        else
            ShowMenu()
        end if
    end if
end sub

sub SetLang(lang as string)
    m.lang = lang
    m.reg.Write("lang", lang)
    m.reg.Flush()
    ApplyLang()
end sub

' First launch: the two languages, each written in itself.
sub ShowLangPicker()
    m.prevPhase = "menu"
    m.phase = "menu"
    m.menu.visible = true
    m.menuSpin.control = "start"
    m.menuItems = ["pick_fa", "pick_en"]
    m.menuFocus = 0
    DrawMenu()
    m.menuFooter.text = Fa("زبان را انتخاب کنید") + "      ·      Choose your language"
end sub

sub HideOverlays()
    m.menu.visible = false
    m.menuSpin.control = "stop"
    m.help.visible = false
    m.result.visible = false
end sub

sub ShowHelp()
    m.phase = "help"
    m.menu.visible = false
    m.help.visible = true
    m.helpLines.RemoveChildrenIndex(m.helpLines.GetChildCount(), 0)
    lines = [
        ["راهنمای بازی", "How to play", true],
        ["شما با مهره‌های استخوانی بازی می‌کنید و رایانه با مهره‌های آبنوسی.", "You play the bone checkers; the computer plays the ebony ones.", false],
        ["همهٔ مهره‌ها را به خانهٔ خود (پایین راست) ببرید و از صفحه بیرون ببرید.", "Bring all fifteen home (bottom right), then bear them off.", false],
        ["OK تاس را می‌ریزد. با پیکان‌ها مهره را انتخاب کنید و OK بزنید.", "OK rolls. Pick a checker with the arrows and press OK.", false],
        ["ستاره‌های طلایی جاهای مجاز را نشان می‌دهند؛ دورتر یعنی هر دو تاس.", "Gold stars show where it may go; the far ones use both dice.", false],
        ["Back حرکت را برمی‌گرداند. مهرهٔ تنها را می‌شود زد.", "Back takes a move back. A lone checker can be hit.", false],
        ["مارس (هیچ مهره‌ای بیرون نرفته) دو امتیاز دارد.", "A gammon (none borne off) is worth two points.", false],
        ["OK یا Back برای بازگشت", "OK or Back to return", true],
    ]
    y = 0
    for each ln in lines
        lf = m.helpLines.CreateChild("Label")
        lf.text = L(ln[0], ln[1])
        lf.translation = [0, y]
        lf.width = 1520
        lf.horizAlign = "right"
        if m.lang = "en"
            lf.horizAlign = "left"
        end if
        f1 = CreateObject("roSGNode", "Font")
        f1.uri = "pkg:/fonts/Vazirmatn-Bold.ttf"
        f1.size = 32
        if ln[2]
            f1.size = 38
        end if
        lf.font = f1
        lf.color = "#F3D589FF"
        if not ln[2]
            lf.color = "#E6DFC8FF"
        end if
        y = y + 88
    end for
end sub

' ---------------------------------------------------------------------------------------------------------
' keys

function onKeyEvent(key as string, press as boolean) as boolean
    if not press
        return false
    end if
    if m.phase = "ad"
        return true
    end if
    if m.phase = "menu"
        if key = "up" and m.menuFocus > 0
            m.menuFocus = m.menuFocus - 1
            Play(m.sTick)
            DrawMenu()
        else if key = "down" and m.menuFocus < m.menuItems.Count() - 1
            m.menuFocus = m.menuFocus + 1
            Play(m.sTick)
            DrawMenu()
        else if key = "OK"
            MenuOk()
        else if key = "back"
            if m.prevPhase <> "menu" and m.prevPhase <> "over" and m.prevPhase <> "ad" and m.menuItems[0] = "resume"
                ' Back in the pause menu returns to the game
                m.menuFocus = 0
                MenuOk()
            else
                m.top.exitApp = true
            end if
        end if
        return true
    end if
    if m.phase = "help"
        if key = "OK" or key = "back"
            m.help.visible = false
            ShowMenuKeepPrev()
        end if
        return true
    end if
    if m.phase = "over"
        if key = "OK"
            AfterGameOver()
        else if key = "back"
            m.result.visible = false
            m.resultSpin.control = "stop"
            ShowMenu()
        end if
        return true
    end if
    if key = "options" and (m.phase = "roll" or m.phase = "move" or m.phase = "opening")
        ShowMenu()
        return true
    end if
    if m.phase = "opening"
        if key = "OK"
            StartRoll("open")
        else if key = "back"
            ShowMenu()
        end if
        return true
    end if
    if m.phase = "roll"
        if key = "OK" or key = "play"
            ClearMarks()
            StartRoll("w")
        else if key = "back"
            ShowMenu()
        end if
        return true
    end if
    if m.phase = "move"
        if key = "left" or key = "right" or key = "up" or key = "down"
            MoveFocus(key)
        else if key = "OK"
            OnOkMove()
        else if key = "back"
            OnBackMove()
        end if
        return true
    end if
    if m.phase = "endwait"
        if key = "back" and m.history.Count() > 0
            UndoStep()
        else if key = "OK"
            m.endTurnTimer.control = "stop"
            OnEndTurn()
        end if
        return true
    end if
    ' rolling, anim, ai, pass: wait
    return true
end function

' Back from help returns to the menu as it was (keeping Resume if a game was paused).
sub ShowMenuKeepPrev()
    prev = m.prevPhase
    ShowMenu()
    m.prevPhase = prev
    m.menuItems = []
    if prev <> "menu" and prev <> "over" and prev <> "ad"
        m.menuItems.Push("resume")
    else if SavedGame() <> invalid
        m.menuItems.Push("continue")
    end if
    m.menuItems.Push("new")
    m.menuItems.Push("level")
    m.menuItems.Push("music")
    m.menuItems.Push("language")
    m.menuItems.Push("help")
    m.menuFocus = m.menuItems.Count() - 1
    DrawMenu()
end sub
