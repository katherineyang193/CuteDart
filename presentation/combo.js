/* Presentation model. Scores are snapshots from the game, never written back. */
(() => {
  const cfg = window.CuteDartV11Config;
  const level = count => cfg.levels[Math.min(count, cfg.levels.length - 1)];
  function tierOf(hit) {
    if (hit.label === 'BUST' || hit.score <= 0) return 'normal';
    if (hit.kind === 'bull') return 'bull';
    return hit.score >= cfg.highScore || ['triple', 'double'].includes(hit.kind) ? 'high' : 'normal';
  }

  // A tie has no crown. Keeping the last deficit through a tie allows a real comeback.
  function standings(scores) {
    const ranked = scores.slice().sort((a,b) => a-b);
    const gap = ranked[1] - ranked[0];
    return {
      leader: gap > 0 ? scores.indexOf(ranked[0]) : -1,
      gap, close: gap <= cfg.closeGap && scores.some(n => n !== scores[0]),
      winner: scores.indexOf(0)
    };
  }

  class Match {
    constructor(scores = []) {
      this.duel = scores.length > 1;
      this.players = (this.duel ? scores : [null]).map(score => ({
        score, combo:0, best:0, hot:0, round:0, last:null, bestRound:0,
        darts:0, behind:false, comeback:false, busted:false
      }));
    }
    accept(hit, index = 0, remaining = null, turnEnd = false) {
      const p = this.players[index];
      const bust = hit.label === 'BUST';
      const valid = !bust && hit.score > 0;
      const tier = tierOf(hit);
      p.darts++;
      p.combo = valid ? p.combo + 1 : 0;
      p.hot = tier === 'normal' ? 0 : p.hot + 1;
      p.best = Math.max(p.best, p.combo);
      p.round = bust && this.duel ? 0 : p.round + (valid ? hit.score : 0);
      p.busted = this.duel && bust;
      let comeback = false, race = null;
      if (this.duel) {
        p.score = remaining;
        const scores = this.players.map(player => player.score);
        race = standings(scores);
        const lowest = Math.min(...scores);
        comeback = valid && race.leader === index && p.behind;
        this.players.forEach((player, i) => {
          if (player.score > lowest) {
            player.behind = true;
            player.comeback = false;
          } else if (i === race.leader) {
            player.behind = false;
            if (i === index) player.comeback ||= comeback;
          }
        });
      }
      const round = p.round;
      if (turnEnd) this.endTurn(index);
      return { index, tier, valid, bust, comeback, race, round, turnEnd,
        combo:p.combo, hot:p.hot, behind:p.behind, level:level(p.combo) };
    }
    endTurn(index = 0) {
      const p = this.players[index];
      p.last = p.round;
      p.bestRound = Math.max(p.bestRound, p.last);
      p.round = 0;
    }
  }

  // A single mascot action per dart. The meter carries the simultaneous combo.
  function direction(hit, event) {
    const { valid, tier, level, behind, hot, comeback, race, index } = event;
    const close = race?.close && race.winner < 0;
    const move = !valid ? 'puzzled' : tier === 'bull' ? 'dance' :
      level?.move || (tier === 'high' || hit.score >= cfg.mediumScore ? 'wiggle' : 'clap');
    const cue = comeback ? 'COMEBACK!' : !valid ? hit.label :
      tier === 'bull' ? 'BULLSEYE!' : hot >= 2 ? 'ON FIRE!' :
      tier === 'high' ? 'GREAT SHOT!' : close ? '緊咬比分！' : '';
    const bubble = !valid ? (behind ? '再來一鏢！' : '咦？') :
      tier === 'bull' ? '卡皮開跳！' : comeback ? '逆轉啦！' :
      behind ? '追得上！' : level ? level.bubble :
      move === 'wiggle' ? '扭一下～' : '好球！';
    return {move, cue, bubble, close, winning:race?.winner === index};
  }
  window.CuteDartCombo = { Match, standings, tierOf, level, direction };
})();
