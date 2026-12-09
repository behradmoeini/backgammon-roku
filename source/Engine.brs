' Backgammon (Takhte Nard) rules and the computer player. Plain functions, no SceneGraph: the game scene and
' the AI task both include this file, and tests/test.sh runs it on a Mac with the brs interpreter.
'
' The board as stored (a "state") is seen from White, the human: p[1..24], positive = White checkers,
' negative = Black. White moves 24 -> 1 and bears off below point 1; Black moves 1 -> 24.
'   state = { p: [0..25], barW, barB, offW, offB }
'
' The rules are written once, for "the side to move", on a VIEW of the board turned to that side:
'   view = { q: [0..25], bar, oppBar, off, oppOff }
' q[i] > 0 are the mover's checkers on its point i (it moves from 24 down to 1, then off = 0), q[i] < 0 the
' opponent's. The mover's bar is point 25. For White q = p; for Black q[i] = -p[25 - i].
'
' A step moves one checker by one die: { from, to, die }; from 25 = from the bar, to 0 = borne off.

function Bg_NewState() as object
    p = []
    for i = 0 to 25
        p.Push(0)
    end for
    p[24] = 2
    p[13] = 5
    p[8] = 3
    p[6] = 5
    p[1] = -2
    p[12] = -5
    p[17] = -3
    p[19] = -5
    return { p: p, barW: 0, barB: 0, offW: 0, offB: 0 }
end function

function Bg_CopyState(s as object) as object
    p = []
    for i = 0 to 25
        p.Push(s.p[i])
    end for
    return { p: p, barW: s.barW, barB: s.barB, offW: s.offW, offB: s.offB }
end function

function Bg_View(s as object, side as string) as object
    q = []
    for i = 0 to 25
        q.Push(0)
    end for
    if side = "w"
        for i = 1 to 24
            q[i] = s.p[i]
        end for
        return { q: q, bar: s.barW, oppBar: s.barB, off: s.offW, oppOff: s.offB }
    end if
    for i = 1 to 24
        q[i] = -s.p[25 - i]
    end for
    return { q: q, bar: s.barB, oppBar: s.barW, off: s.offB, oppOff: s.offW }
end function

function Bg_FromView(v as object, side as string) as object
    p = []
    for i = 0 to 25
        p.Push(0)
    end for
    if side = "w"
        for i = 1 to 24
            p[i] = v.q[i]
        end for
        return { p: p, barW: v.bar, barB: v.oppBar, offW: v.off, offB: v.oppOff }
    end if
    for i = 1 to 24
        p[25 - i] = -v.q[i]
    end for
    return { p: p, barW: v.oppBar, barB: v.bar, offW: v.oppOff, offB: v.off }
end function

' A point of the mover's view as a board point of the stored state (25/0 stay bar/off).
function Bg_BoardPoint(i as integer, side as string) as integer
    if side = "w" or i = 0 or i = 25
        return i
    end if
    return 25 - i
end function

function Bg_CopyView(v as object) as object
    q = []
    for i = 0 to 25
        q.Push(v.q[i])
    end for
    return { q: q, bar: v.bar, oppBar: v.oppBar, off: v.off, oppOff: v.oppOff }
end function

' Where a checker on `from` lands with die d, or -1 if that step is not allowed.
function Bg_StepTo(v as object, from as integer, d as integer) as integer
    q = v.q
    if v.bar > 0
        if from <> 25
            return -1
        end if
        dest = 25 - d
        if q[dest] >= -1
            return dest
        end if
        return -1
    end if
    if from < 1 or from > 24
        return -1
    end if
    if q[from] <= 0
        return -1
    end if
    dest = from - d
    if dest >= 1
        if q[dest] >= -1
            return dest
        end if
        return -1
    end if
    ' bearing off: every checker must be home (points 1..6)
    for i = 7 to 24
        if q[i] > 0
            return -1
        end if
    end for
    if dest = 0
        return 0
    end if
    ' a die larger than needed may bear off only the rearmost checker
    for i = from + 1 to 6
        if q[i] > 0
            return -1
        end if
    end for
    return 0
end function

function Bg_Apply(v as object, from as integer, dest as integer) as object
    n = Bg_CopyView(v)
    if from = 25
        n.bar = n.bar - 1
    else
        n.q[from] = n.q[from] - 1
    end if
    if dest = 0
        n.off = n.off + 1
    else if n.q[dest] = -1
        n.q[dest] = 1
        n.oppBar = n.oppBar + 1
    else
        n.q[dest] = n.q[dest] + 1
    end if
    return n
end function

function Bg_Sources(v as object) as object
    if v.bar > 0
        return [25]
    end if
    out = []
    for i = 24 to 1 step -1
        if v.q[i] > 0
            out.Push(i)
        end if
    end for
    return out
end function

' A short string for a view (one character a point), used to share work between equal positions.
function Bg_Key(v as object) as string
    k = ""
    for i = 1 to 24
        k = k + Chr(80 + v.q[i])
    end for
    return k + Chr(80 + v.bar) + Chr(80 + v.oppBar) + Chr(80 + v.off)
end function

function Bg_DiceKey(dice as object) as string
    k = ""
    for each d in dice
        k = k + d.ToStr()
    end for
    return k
end function

function Bg_RemoveDie(dice as object, d as integer) as object
    out = []
    removed = false
    for each x in dice
        if not removed and x = d
            removed = true
        else
            out.Push(x)
        end if
    end for
    return out
end function

' The dice to play for a roll: four of a kind for doubles.
function Bg_DiceFor(d1 as integer, d2 as integer) as object
    if d1 = d2
        return [d1, d1, d1, d1]
    end if
    return [d1, d2]
end function

' How many of the dice can be played from here, at most.
function Bg_MaxDepth(v as object, dice as object, memo as object) as integer
    if dice.Count() = 0
        return 0
    end if
    key = Bg_Key(v) + "|" + Bg_DiceKey(dice)
    if memo.DoesExist(key)
        return memo[key]
    end if
    best = 0
    seen = {}
    sources = Bg_Sources(v)
    for each d in dice
        if best < dice.Count() and not seen.DoesExist(d.ToStr())
            seen[d.ToStr()] = true
            rest = Bg_RemoveDie(dice, d)
            for each from in sources
                if best < dice.Count()
                    dest = Bg_StepTo(v, from, d)
                    if dest >= 0
                        c = 1 + Bg_MaxDepth(Bg_Apply(v, from, dest), rest, memo)
                        if c > best
                            best = c
                        end if
                    end if
                end if
            end for
        end if
    end for
    memo[key] = best
    return best
end function

' The steps the mover may take now with these dice: each one must still let it play as many dice as it can
' in all, and when only one of two different dice can be played at all, it must be the larger if possible.
function Bg_LegalSteps(v as object, dice as object, memo = invalid as object) as object
    if memo = invalid
        memo = {}
    end if
    total = Bg_MaxDepth(v, dice, memo)
    steps = []
    if total = 0
        return steps
    end if
    seen = {}
    sources = Bg_Sources(v)
    for each d in dice
        if not seen.DoesExist(d.ToStr())
            seen[d.ToStr()] = true
            rest = Bg_RemoveDie(dice, d)
            for each from in sources
                dest = Bg_StepTo(v, from, d)
                if dest >= 0
                    if 1 + Bg_MaxDepth(Bg_Apply(v, from, dest), rest, memo) = total
                        steps.Push({ from: from, to: dest, die: d })
                    end if
                end if
            end for
        end if
    end for
    if total = 1 and dice.Count() = 2 and dice[0] <> dice[1]
        hi = dice[0]
        if dice[1] > hi
            hi = dice[1]
        end if
        big = []
        for each s in steps
            if s.die = hi
                big.Push(s)
            end if
        end for
        if big.Count() > 0
            steps = big
        end if
    end if
    return steps
end function

' Every different position the mover can end its turn in: key -> { v: final view, path: [steps] }.
function Bg_AllFinals(v as object, dice as object) as object
    out = {}
    Bg_Walk(v, dice, [], {}, {}, out)
    return out
end function

sub Bg_Walk(v as object, dice as object, path as object, memo as object, visited as object, out as object)
    vk = Bg_Key(v) + "|" + Bg_DiceKey(dice)
    if visited.DoesExist(vk)
        return
    end if
    visited[vk] = true
    steps = []
    if dice.Count() > 0
        steps = Bg_LegalSteps(v, dice, memo)
    end if
    if steps.Count() = 0
        k = Bg_Key(v)
        if not out.DoesExist(k)
            out[k] = { v: v, path: path }
        end if
        return
    end if
    for each s in steps
        np = []
        np.Append(path)
        np.Push(s)
        Bg_Walk(Bg_Apply(v, s.from, s.to), Bg_RemoveDie(dice, s.die), np, memo, visited, out)
    end for
end sub

function Bg_PipCount(v as object) as integer
    n = v.bar * 25
    for i = 1 to 24
        if v.q[i] > 0
            n = n + v.q[i] * i
        end if
    end for
    return n
end function

' 0 = still playing; otherwise who won ("w"/"b") and how much: 1 single, 2 gammon, 3 backgammon.
function Bg_Result(s as object) as object
    if s.offW = 15
        return { winner: "w", points: Bg_WinPoints(Bg_View(s, "b"), s.offB) }
    end if
    if s.offB = 15
        return { winner: "b", points: Bg_WinPoints(Bg_View(s, "w"), s.offW) }
    end if
    return invalid
end function

' The loser's view: a gammon if it has borne off none, a backgammon if it also still has a checker on the bar
' or in the winner's home board (the loser's points 19..24).
function Bg_WinPoints(loser as object, loserOff as integer) as integer
    if loserOff > 0
        return 1
    end if
    if loser.bar > 0
        return 3
    end if
    for i = 19 to 24
        if loser.q[i] > 0
            return 3
        end if
    end for
    return 2
end function

' ---------------------------------------------------------------------------------------------------------
' The computer player: it tries every position it can end the turn in and keeps the one this scores best.
' `v` is the mover's view after its move (the opponent moves next).

function Bg_Eval(v as object) as float
    q = v.q
    myPip = v.bar * 25
    oppPip = v.oppBar * 25
    lowestOpp = 25
    highestMine = 0
    for i = 1 to 24
        if q[i] > 0
            myPip = myPip + q[i] * i
            if i > highestMine
                highestMine = i
            end if
        else if q[i] < 0
            oppPip = oppPip - q[i] * (25 - i)
            if i < lowestOpp
                lowestOpp = i
            end if
        end if
    end for
    if v.oppBar > 0
        lowestOpp = 0
    end if
    if v.bar > 0
        highestMine = 25
    end if
    score = (oppPip - myPip) * 1.0
    if highestMine <= lowestOpp
        ' a pure race: only the pips and the checkers off count
        return score * 2 + v.off * 4
    end if

    ' points made: home board, the bar point, anchors in the opponent's home; a long prime counts extra
    runLen = 0
    bestRun = 0
    for i = 1 to 24
        if q[i] >= 2
            runLen = runLen + 1
            if runLen > bestRun
                bestRun = runLen
            end if
            if i <= 6
                score = score + 4
            else if i = 7
                score = score + 3.5
            else if i >= 19
                score = score + 2.5
            else
                score = score + 1.5
            end if
            if q[i] > 4
                score = score - (q[i] - 4) * 0.8
            end if
        else
            runLen = 0
        end if
    end for
    score = score + bestRun * bestRun * 1.2

    ' blots: how many of the 36 rolls hit each one directly (from the bar too), and what being hit there costs
    shots = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3]
    for i = 1 to 24
        if q[i] = 1
            hits = 0
            for j = 0 to i - 1
                dist = i - j
                if dist <= 12
                    has = false
                    if j = 0
                        has = v.oppBar > 0
                    else
                        has = q[j] < 0
                    end if
                    if has
                        hits = hits + shots[dist]
                    end if
                end if
            end for
            if hits > 36
                hits = 36
            end if
            if hits > 0
                score = score - hits / 36.0 * (6 + i * 0.7)
            end if
        end if
    end for
    score = score + v.oppBar * 5 - v.bar * 5
    return score
end function

' Every final position, found in one pass (2026-12-08: the old walk re-checked how many dice could still be
' played at every step and was far too slow on a Roku with doubles). Steps are tried in a fixed order so the
' same position is not reached twice: with doubles each checker moved starts no higher than the one before,
' with two dice both orders are tried. Then only the leaves that play the most dice are kept, and when just
' one of two different dice can be played, the larger one if it can be.
function Bg_FastFinals(v as object, dice as object) as object
    ctx = { leaves: [], maxUsed: 0 }
    if dice.Count() = 4
        Bg_FastWalk(v, dice[0], 4, 25, [], ctx)
    else if dice.Count() = 2
        Bg_FastWalk2(v, dice[0], dice[1], [], ctx)
        Bg_FastWalk2(v, dice[1], dice[0], [], ctx)
    end if
    out = []
    hiDie = 0
    if ctx.maxUsed = 1 and dice.Count() = 2
        hiDie = dice[0]
        if dice[1] > hiDie
            hiDie = dice[1]
        end if
        hasHi = false
        for each lf in ctx.leaves
            if lf.path.Count() = 1 and lf.path[0].die = hiDie
                hasHi = true
            end if
        end for
        if not hasHi
            hiDie = 0
        end if
    end if
    for each lf in ctx.leaves
        if lf.path.Count() = ctx.maxUsed
            if hiDie = 0 or lf.path[0].die = hiDie
                out.Push(lf)
            end if
        end if
    end for
    return out
end function

' doubles: `left` steps of die d remain; the next checker moved starts at `maxFrom` or lower
sub Bg_FastWalk(v as object, d as integer, left as integer, maxFrom as integer, path as object, ctx as object)
    moved = false
    if left > 0
        for from = maxFrom to 1 step -1
            if from = 25 or v.q[from] > 0
                dest = Bg_StepTo(v, from, d)
                if dest >= 0
                    moved = true
                    np = []
                    np.Append(path)
                    np.Push({ from: from, to: dest, die: d })
                    Bg_FastWalk(Bg_Apply(v, from, dest), d, left - 1, from, np, ctx)
                end if
            end if
        end for
    end if
    if not moved
        Bg_Leaf(v, path, ctx)
    end if
end sub

' two different dice: play a, then b
sub Bg_FastWalk2(v as object, a as integer, b as integer, path as object, ctx as object)
    moved = false
    for each from in Bg_Sources(v)
        dest = Bg_StepTo(v, from, a)
        if dest >= 0
            moved = true
            n = Bg_Apply(v, from, dest)
            st = { from: from, to: dest, die: a }
            moved2 = false
            for each from2 in Bg_Sources(n)
                dest2 = Bg_StepTo(n, from2, b)
                if dest2 >= 0
                    moved2 = true
                    Bg_Leaf(Bg_Apply(n, from2, dest2), [st, { from: from2, to: dest2, die: b }], ctx)
                end if
            end for
            if not moved2
                Bg_Leaf(n, [st], ctx)
            end if
        end if
    end for
    if not moved
        Bg_Leaf(v, [], ctx)
    end if
end sub

sub Bg_Leaf(v as object, path as object, ctx as object)
    if path.Count() > ctx.maxUsed
        ctx.maxUsed = path.Count()
    end if
    if path.Count() = ctx.maxUsed
        ctx.leaves.Push({ v: v, path: path })
    end if
end sub

' The steps the computer plays. level: 0 easy, 1 normal, 2 hard (easier levels add noise to the scores).
function Bg_ChooseMove(s as object, side as string, dice as object, level as integer) as object
    finals = Bg_FastFinals(Bg_View(s, side), dice)
    noises = [30.0, 8.0, 0.0]
    noise = noises[level]
    best = invalid
    bestScore = -1.0e9
    for each f in finals
        sc = Bg_Eval(f.v)
        if noise > 0
            sc = sc + Rnd(0) * noise
        end if
        if best = invalid or sc > bestScore
            best = f
            bestScore = sc
        end if
    end for
    if best = invalid
        return []
    end if
    return best.path
end function
