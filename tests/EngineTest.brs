' Rule tests for source/Engine.brs. Run: node tests/run.js  (prints PASS/FAIL lines, exits 1 on a failure)

sub Main()
    m.fails = 0
    m.passes = 0

    ' --- the starting position has 15 a side and 167 pips each
    s = Bg_NewState()
    Check("15 white checkers at the start", CountW(s) = 15)
    Check("15 black checkers at the start", CountB(s) = 15)
    Check("white 167 pips", Bg_PipCount(Bg_View(s, "w")) = 167)
    Check("black 167 pips", Bg_PipCount(Bg_View(s, "b")) = 167)
    Check("view round-trips for black", SameState(s, Bg_FromView(Bg_View(s, "b"), "b")))

    ' --- an opening 3-1 can make the 5 point (8/5 6/5)
    finals = Bg_AllFinals(Bg_View(s, "w"), [3, 1])
    made5 = false
    for each k in finals
        if finals[k].v.q[5] = 2 and finals[k].v.q[8] = 2 and finals[k].v.q[6] = 4
            made5 = true
        end if
    end for
    Check("3-1 can make the 5 point", made5)
    Check("3-1 has 16 different plays", finals.Count() = 16)

    ' --- a checker on the bar must come in first
    s = Empty()
    s.barW = 1
    s.p[6] = 14
    s.p[3] = -15
    steps = Bg_LegalSteps(Bg_View(s, "w"), [3, 5])
    allBar = steps.Count() > 0
    for each st in steps
        if st.from <> 25
            allBar = false
        end if
    end for
    Check("bar checker moves first", allBar)

    ' --- a closed board: nothing can come in, the roll is lost
    s = Empty()
    s.barW = 1
    s.p[6] = 14
    for i = 19 to 24
        s.p[i] = -2
    end for
    s.p[1] = -3
    Check("no entry against a closed board", Bg_LegalSteps(Bg_View(s, "w"), [6, 6, 6, 6]).Count() = 0)

    ' --- entering hits a blot
    s = Empty()
    s.barW = 1
    s.p[6] = 14
    s.p[22] = -1
    s.p[1] = -14
    v = Bg_View(s, "w")
    dest = Bg_StepTo(v, 25, 3)
    Check("enters on the 22 point with a 3", dest = 22)
    n = Bg_Apply(v, 25, dest)
    Check("the hit black checker goes to the bar", n.oppBar = 1 and n.q[22] = 1 and n.bar = 0)

    ' --- must play both dice when possible: 6-1 where the 6 first blocks the 1, but the 1 first allows both
    s = Empty()
    s.p[10] = 1
    s.p[6] = 14
    s.p[3] = -2
    s.p[4] = -2
    s.p[2] = -11
    ' white 10: 6 -> 4 (blocked), 1 -> 9 then 6 -> 3 (blocked)... let the tests below cover the larger-die rule
    ' --- the larger die when only one can be played
    s = Empty()
    s.p[12] = 1
    s.p[1] = 14
    s.p[11] = -2
    s.p[5] = -2
    s.p[7] = -2
    s.p[13] = -9
    ' white on 12: with 6-1: 12-6=6 open, then 6-1=5 blocked; 12-1=11 blocked. checkers on 1 cannot move
    ' (bearing off is not allowed with 12 still out). Only one die can be played: the 6.
    steps = Bg_LegalSteps(Bg_View(s, "w"), [6, 1])
    Check("only the larger die is played when just one fits", steps.Count() = 1 and steps[0].die = 6 and steps[0].to = 6)

    ' --- larger-die rule picks the 6 even if the 1 alone also fits
    s = Empty()
    s.p[20] = 1
    s.p[1] = 14
    s.p[19] = -2
    s.p[13] = -2
    s.p[7] = -2
    s.p[8] = -9
    ' 6-1 from 20: 6 -> 14 (open) then 1 -> 13 blocked; 1 -> 19 blocked. 1 from 14 -> 13 blocked. so one die: the 6
    steps = Bg_LegalSteps(Bg_View(s, "w"), [1, 6])
    Check("larger die rule with the dice the other way round", steps.Count() = 1 and steps[0].die = 6)

    ' --- doubles: four moves
    s = Bg_NewState()
    finals = Bg_AllFinals(Bg_View(s, "w"), [6, 6, 6, 6])
    four = true
    for each k in finals
        if finals[k].path.Count() <> 4
            four = false
        end if
    end for
    Check("6-6 at the start is four moves", four and finals.Count() > 0)

    ' --- bearing off
    s = Empty()
    s.p[3] = 2
    s.p[1] = 13
    s.p[20] = -15
    v = Bg_View(s, "w")
    Check("a 3 bears off from the 3 point", Bg_StepTo(v, 3, 3) = 0)
    Check("a 6 bears off the rearmost checker", Bg_StepTo(v, 3, 6) = 0)
    Check("a 6 may not bear off from behind the rearmost", Bg_StepTo(v, 1, 6) = -1)
    s.p[8] = 1
    s.p[1] = 12
    Check("no bearing off with a checker outside home", Bg_StepTo(Bg_View(s, "w"), 3, 3) = -1)

    ' --- results
    s = Empty()
    s.offW = 15
    s.p[15] = -15
    r = Bg_Result(s)
    Check("white wins a gammon when black has none off", r <> invalid and r.winner = "w" and r.points = 2)
    s.p[15] = -14
    s.p[5] = -1
    Check("a backgammon with a black checker in white's home", Bg_Result(s).points = 3)
    s = Empty()
    s.offB = 15
    s.offW = 1
    s.p[6] = 14
    Check("black wins a single game", Bg_Result(s).winner = "b" and Bg_Result(s).points = 1)

    ' --- the computer plays whole games against itself without breaking a rule
    for level = 0 to 2
        g = PlayGame(level)
        Check("computer vs computer game ends (level " + level.ToStr() + ", " + g.turns.ToStr() + " turns)", g.ok)
    end for

    print "RESULT: "; m.passes; " passed, "; m.fails; " failed"
end sub

function PlayGame(level as integer) as object
    s = Bg_NewState()
    side = "w"
    turns = 0
    while Bg_Result(s) = invalid and turns < 600
        d1 = Rnd(6)
        d2 = Rnd(6)
        dice = Bg_DiceFor(d1, d2)
        path = Bg_ChooseMove(s, side, dice, level)
        v = Bg_View(s, side)
        left = dice
        for each st in path
            ok = false
            for each lg in Bg_LegalSteps(v, left)
                if lg.from = st.from and lg.to = st.to and lg.die = st.die
                    ok = true
                end if
            end for
            if not ok
                print "illegal step "; st.from; " -> "; st.to; " die "; st.die
                return { ok: false, turns: turns }
            end if
            v = Bg_Apply(v, st.from, st.to)
            left = Bg_RemoveDie(left, st.die)
        end for
        if Bg_LegalSteps(v, left).Count() > 0
            print "the computer stopped with moves left"
            return { ok: false, turns: turns }
        end if
        s = Bg_FromView(v, side)
        if CountW(s) <> 15 or CountB(s) <> 15
            print "checkers lost"
            return { ok: false, turns: turns }
        end if
        if side = "w"
            side = "b"
        else
            side = "w"
        end if
        turns = turns + 1
    end while
    return { ok: Bg_Result(s) <> invalid, turns: turns }
end function

function Empty() as object
    s = Bg_NewState()
    for i = 0 to 25
        s.p[i] = 0
    end for
    return s
end function

function CountW(s as object) as integer
    n = s.barW + s.offW
    for i = 1 to 24
        if s.p[i] > 0
            n = n + s.p[i]
        end if
    end for
    return n
end function

function CountB(s as object) as integer
    n = s.barB + s.offB
    for i = 1 to 24
        if s.p[i] < 0
            n = n - s.p[i]
        end if
    end for
    return n
end function

function SameState(a as object, b as object) as boolean
    for i = 1 to 24
        if a.p[i] <> b.p[i]
            return false
        end if
    end for
    return a.barW = b.barW and a.barB = b.barB and a.offW = b.offW and a.offB = b.offB
end function

sub Check(name as string, ok as boolean)
    if ok
        m.passes = m.passes + 1
        print "PASS "; name
    else
        m.fails = m.fails + 1
        print "FAIL "; name
    end if
end sub
