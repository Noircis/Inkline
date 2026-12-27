// Metronome mockups: styles of the pages. Every color, text size and corner is a token of css/base.css.
export const CSS = `
html,body{height:100%}
body{overflow:hidden}
h1,h2,h3,p,ul,ol{margin:0;padding:0;list-style:none}
button{border:0;background:none;padding:0;color:inherit;font:inherit}
.i{width:22px;height:22px;flex:none}
.g{font-family:var(--f-music);font-weight:400}
.muted{color:var(--muted)}
.app{height:100dvh;max-width:560px;margin:0 auto;display:flex;flex-direction:column;background:var(--bg)}
/* Header */
.hd{display:flex;align-items:center;min-height:52px;padding:0 6px;flex:none}
.hd h1{font:700 var(--t-l) var(--f-display);flex:1;padding-left:4px}
.ib{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}
.tb{min-height:44px;padding:0 10px;display:inline-flex;align-items:center;gap:6px;font-weight:600}
.scroll{flex:1;min-height:0;overflow:hidden;padding:0 12px 16px}
/* Beats */
.beats{display:flex;flex-direction:column;gap:6px;padding:4px 8px 0;flex:none}
.brow{display:flex;justify-content:center;gap:8px}
.grp{display:flex;gap:2px;min-width:0;flex:0 1 calc(var(--n)*64px)}
.bt{flex:0 1 64px;width:64px;min-width:0;height:72px;border:1.5px solid var(--line);border-radius:var(--r);background:var(--surface);position:relative;overflow:hidden;display:block}
.bt i{position:absolute;inset:auto 0 0;background:var(--ink);height:calc(var(--lv)*25%)}
.bt b{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:var(--t-s);font-weight:700;color:var(--bg)}
.bt.off{border-style:dashed}.bt.off i{height:0}.bt.off b{color:var(--muted)}
.bt.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
.bt.on i{background:var(--accent)}
.bt.sil{border-color:var(--muted);box-shadow:0 0 0 2px var(--muted)}.bt.sil i{background:var(--muted)}
.bt.sel{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
.grouped .grp{padding-bottom:7px;border-bottom:2px solid var(--line)}
.blk .beats{padding:0}.blk .bt,.c .blk .bt,.s .blk .bt{height:48px}
.poly{display:flex;align-items:center;gap:8px;padding:10px 24px 0;color:var(--muted);font-size:var(--t-s)}
.poly i{flex:1;height:12px;border-radius:var(--r-s);background:var(--ink)}.poly i.on{background:var(--accent)}
/* Tempo */
.num{font:700 64px/1 var(--f-display);font-variant-numeric:tabular-nums}
.unit{font-size:var(--g-l);color:var(--muted)}
.trow .unit .g{font-size:34px}
.mark{color:var(--muted);font-size:var(--t-m)}
.trow{display:flex;align-items:center;gap:6px;padding:12px 12px 4px;flex:none}
.tnum{flex:1;text-align:center;white-space:nowrap}
.tnum .unit{margin-right:2px}
.trow .mark{display:block;margin-top:2px}
.stp{width:44px;height:48px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);font-weight:600;display:inline-flex;align-items:center;justify-content:center;flex:none}
.stp.lg{font-size:var(--g-m)}
/* Dock */
.dock{flex:none;padding:10px 12px 16px;background:var(--bg);border-top:1px solid var(--rule);display:flex;flex-direction:column;gap:8px}
.dk{display:flex;gap:8px}
.go{flex:1;min-height:60px;border-radius:var(--r);background:var(--ink);color:var(--bg);font-weight:700;font-size:var(--t-l);display:inline-flex;align-items:center;justify-content:center;gap:8px}
.tap{min-width:88px;min-height:60px;border:1.5px solid var(--line);border-radius:var(--r);background:var(--surface);font-weight:700;letter-spacing:.06em}
.dk .stp{flex:1;width:auto;height:52px}
.c .dk .tap{flex:1.5;min-width:0;min-height:52px}
/* Lists and rows */
.st{font-weight:600;font-size:var(--t-s);color:var(--muted);margin:14px 4px 6px}
.list{background:var(--surface);border:1px solid var(--rule);border-radius:var(--r-l);overflow:hidden}
.list+.list,.list+.btn,.btn+.list,.seg+.list,.hint+.list,.f2+.list{margin-top:10px}
.row{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;padding:2px 12px 2px 14px;text-align:left}
.list>*+*{border-top:1px solid var(--rule)}
.row .l{flex:1;min-width:0;font-weight:500}
.row .l small,.pr small{display:block;font-weight:400;color:var(--muted);font-size:var(--t-s)}
.row .v{color:var(--muted);white-space:nowrap}
.row.act .v{color:var(--accent);font-weight:600}
.row .i{width:18px;height:18px;color:var(--muted)}
.row.act .i{color:var(--accent)}
.pr{flex:1;min-width:0;min-height:52px;text-align:left;font-weight:600}
.row:has(.sel){min-height:54px}
.blk{padding:10px 10px 12px}
.blk>b{padding:0 4px}
.blk>b{display:flex;justify-content:space-between;font-weight:500;margin-bottom:6px}
.blk>b span{color:var(--muted);font-weight:400}
.seg{display:flex;background:var(--fill);border-radius:var(--r);padding:2px}
.seg button{flex:1 1 auto;min-width:0;min-height:44px;padding:0 4px;border-radius:6px;color:var(--muted);white-space:nowrap}
.seg.eq button{flex:1 1 0}
.seg .on{background:var(--surface);color:var(--accent);font-weight:600;box-shadow:0 0 0 1.5px var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{min-height:44px;min-width:48px;padding:0 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);font-weight:500;white-space:nowrap}
.chip.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent);font-weight:600}
.sel{min-height:44px;padding:0 8px 0 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);display:inline-flex;align-items:center;gap:4px;font-weight:600;white-space:nowrap}
.sel .i{width:18px;height:18px;color:var(--muted)}
.f2{display:flex;align-items:center;gap:8px}
.f2 .sel{flex:1;justify-content:space-between}
.sw{width:46px;height:28px;border-radius:var(--r-full);background:var(--fill);box-shadow:inset 0 0 0 1.5px var(--line);position:relative;flex:none;display:block}
.sw::after{content:'';position:absolute;left:5px;top:5px;width:18px;height:18px;border-radius:50%;background:var(--muted)}
.sw.on{background:var(--accent);box-shadow:none}.sw.on::after{left:23px;background:var(--bg)}
.sld{height:44px;position:relative}
.sld::before{content:'';position:absolute;left:0;right:0;top:20px;height:4px;border-radius:var(--r-s);background:var(--line)}
.sld i{position:absolute;left:0;top:20px;height:4px;width:var(--p);background:var(--accent);border-radius:var(--r-s)}
.sld::after{content:'';position:absolute;left:calc(var(--p) - 12px);top:10px;width:24px;height:24px;border-radius:50%;background:var(--accent)}
.hint{font-size:var(--t-s);color:var(--muted);margin:8px 4px 0}
.btn{justify-content:center}.btn.w{width:100%;margin-top:10px;font-weight:600}
.btn.sm{padding:0 12px}
.field{flex:1;min-width:0;min-height:44px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);color:var(--muted);display:flex;align-items:center;padding:0 12px}
/* Context cards: note, ramp, silences, list */
.ctx{margin:8px 12px 0;flex:none;background:var(--surface);border:1px solid var(--rule);border-radius:var(--r-l);overflow:hidden}
.ctx .cr{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 4px 0 12px;width:100%;text-align:left}
.ctx .cr+.cr{border-top:1px solid var(--rule)}
.ctx .cr .l{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctx b{font-weight:600}.ctx .v{color:var(--accent);font-weight:600;white-space:nowrap}
.ctx .i{width:20px;height:20px}
.ctx .cr>.i{color:var(--muted);margin-right:8px;width:18px;height:18px}
.pg{height:5px;background:var(--rule);display:block}.pg i{display:block;height:100%;width:var(--p);background:var(--accent)}
/* B: tabs */
.tabs{margin:12px 12px 0;flex:none}
.badge{display:inline-block;min-width:20px;border-radius:var(--r-full);background:var(--accent);color:var(--bg);font-size:var(--t-xs);font-weight:700;line-height:20px;margin-left:4px}
.tabs+.scroll{padding-top:12px}
/* C: play screen */
.c .stage{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.c .stage .num{font-size:min(132px,34vw,20vh)}
.c .stage .tn{display:flex;align-items:flex-start}
.c .stage .tn{align-items:flex-end}
.c .stage .unit .g{font-size:48px;line-height:1}
.c .stage .unit{margin:0 6px 4px 0}
.c .stage .mark{margin-top:6px}
.c .bt{height:88px}
.many .bt,.c .many .bt{height:52px}
.s .beats{padding-top:10px}
.s .bt{height:64px}
.ln{display:flex;align-items:center;gap:10px;margin:2px 16px 0;flex:none;color:var(--accent);font-weight:600}
.ln .pg{flex:1;border-radius:var(--r-s);overflow:hidden}
@media (max-height:700px){.c .bt{height:60px}.c .stage .mark{display:none}.c .ctx{margin-top:6px}}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:12px;flex:none}
.tile{min-height:64px;min-width:0;border:1px solid var(--rule);border-radius:var(--r-l);background:var(--surface);text-align:center;padding:4px 2px}
.tile small{display:block;font-size:var(--t-xs);color:var(--muted)}
.tile b{display:block;font-weight:600;white-space:nowrap}
.tile.act b{color:var(--accent)}
.tile.cur{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.sheet{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--bg);border-radius:14px 14px 0 0;border:1px solid var(--rule);border-bottom:0;box-shadow:var(--shadow);margin-top:10px;overflow:hidden}
.sheet .sh{display:flex;align-items:center;min-height:52px;padding:0 4px 0 16px;flex:none}
.sheet .sh h2{flex:1;font:700 var(--t-l) var(--f-display)}
.mini-t{display:flex;align-items:center;justify-content:center;gap:12px;flex:none;padding:0 12px;min-height:48px}
.mini-t .num{font-size:44px}
.side{display:none}
/* Mini-bar */
.under{position:fixed;inset:0;overflow:hidden}.under img{width:100%;display:block}
.mm{position:fixed;left:0;right:0;bottom:0;background:var(--surface);border-top:1px solid var(--rule);box-shadow:var(--shadow);padding-bottom:6px}
.mm .in{max-width:720px;margin:0 auto;display:flex;align-items:center;gap:4px;padding:4px 8px 2px}
.mm .open{flex:1;min-width:0;min-height:48px;display:flex;align-items:center;gap:8px;text-align:left}
.mm .open .t{font-weight:700;font-size:var(--t-l);white-space:nowrap;font-variant-numeric:tabular-nums}
.mm .open small{display:block;color:var(--muted);font-size:var(--t-s);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mm .stop{width:56px;height:48px;border-radius:var(--r);background:var(--ink);color:var(--bg);display:inline-flex;align-items:center;justify-content:center}
.lts{display:flex;gap:3px;height:8px;max-width:720px;margin:0 auto}
.lts i{flex:1;background:var(--rule)}.lts i.h{background:var(--line)}.lts i.on{background:var(--accent)}
/* Round 2: ruler and dial */
.rl{display:flex;align-items:center;gap:8px}
.rl .stp{height:56px;width:48px}
.rule{flex:1;min-width:0;height:56px;position:relative;overflow:hidden;border-radius:var(--r);background:var(--surface);border:1px solid var(--rule)}
.rule::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,var(--surface),transparent 14%,transparent 86%,var(--surface))}
.drag .rule::after{display:none}
.rule i{position:absolute;top:0;width:1.5px;margin-left:-.75px;background:var(--line)}
.rule b{position:absolute;bottom:4px;width:40px;margin-left:-20px;text-align:center;font-size:var(--t-s);font-weight:600;color:var(--muted);font-variant-numeric:tabular-nums}
.rule u{position:absolute;left:50%;top:0;height:30px;width:4px;margin-left:-2px;border-radius:var(--r-s);background:var(--accent)}
.rl.drag .rule{border-color:var(--accent);background:var(--accent-soft)}
.stage.drag .num{color:var(--accent)}
.ring{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 12px}
.dial{width:100%;height:100%;max-width:400px;max-height:400px;display:block}
.dial text{text-anchor:middle;font-family:var(--f-body);fill:var(--muted)}
.sg text{font-size:15px;font-weight:700;fill:var(--bg)}
.sb{fill:var(--surface);stroke:var(--line);stroke-width:1.5}
.sf{fill:var(--ink)}
.sg.off .sb{stroke-dasharray:4 3}.sg.off text{fill:var(--muted)}
.sg.on .sb{stroke:var(--accent);stroke-width:4}.sg.on .sf{fill:var(--accent)}
.sg.sil .sb{stroke:var(--muted);stroke-width:4}.sg.sil .sf{fill:var(--muted)}
.ph{fill:var(--ink)}.ph.on{fill:var(--accent)}
.dial .big{font:700 100px var(--f-display);font-variant-numeric:tabular-nums;fill:var(--ink)}
.dial .mk{font-size:16px}.dial .un{font-family:var(--f-music);font-size:30px}
.dial .nb{font:600 32px var(--f-display);opacity:.7}
.cv{fill:none;stroke:var(--muted);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.drag .big{fill:var(--accent)}.drag .cv{stroke:var(--accent)}
.dock.pl{flex-direction:row;align-items:center;justify-content:space-between}
.pl .tap{min-width:64px;width:64px;min-height:56px}
.pl .pre{border-color:transparent;background:none;letter-spacing:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:600}
.pl .stp{width:56px;height:56px}
.pl .rd{flex:0 0 80px;height:80px;border-radius:50%}
.c .dk.one .tap{flex:0 0 96px;min-height:60px}
.dial .big.sm{font-size:86px}
.dial tspan.un{fill:var(--muted);font-weight:400}
.pl .pre{padding:0}.pl .pre small{font-size:var(--t-xs)}
@media (max-width:380px){.pl .stp{width:48px}.pl .tap{width:56px;min-width:56px}}
.pl .rd .i{width:32px;height:32px}
.hd.live{justify-content:center;gap:8px;color:var(--accent);font-size:var(--g-l)}
.hd.live .num,.wide .hd.live .num{font-size:46px}
.sg.in .sb{stroke-width:0;fill:none}.sg.in .sf{fill:var(--line)}.sg.in:not(.sub) .sf{fill:var(--ink)}.sg.in.on .sf{fill:var(--accent)}
/* Tablet and PC: what you play on the left, the settings on the right */
@media (min-width:700px){
.app.wide{max-width:1040px;max-height:860px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto 1fr auto;column-gap:24px;padding:0 16px}
.wide .hd{grid-column:1/-1;min-height:64px}
.wide .left{grid-column:1;grid-row:2;min-height:0;display:flex;flex-direction:column;justify-content:center}
.wide .dock{grid-column:1;grid-row:3;border:0;padding-bottom:24px}
.wide .side,.wide>.scroll,.wide .right{grid-column:2;grid-row:2/4;min-height:0;overflow:hidden;padding:0 0 24px}
.wide .right{display:flex;flex-direction:column}
.wide .right .tabs{margin:0 12px}
.wide .side{display:block;background:none}
.wide .side .tiles{padding:0 0 12px}
.wide .left .tiles{display:none}
.wide .num{font-size:96px}
.wide .ring{flex:0 1 400px}
.c.wide .stage{flex:0 1 320px}
.c.wide .stage .num{font-size:150px}
}
@media (min-width:1100px){.mm{left:280px}}
@media (max-width:699px){.left,.right{display:contents}}
`;
