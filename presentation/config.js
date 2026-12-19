/* Presentation settings only. The original game owns all input and scoring. */
window.CuteDartV11Config = Object.freeze({
  highScore:40, mediumScore:20, lowScore:5,
  normalMs:900, highMs:1300, bullMs:1900, freezeMs:120,
  cameraImpactDelayMs:520, cameraHoldMs:2600, cameraBullHoldMs:3100,
  danceMs:1800, miniDanceMs:1100, reactionMs:800,
  particles:16, volume:0.10, mascotSize:192, mascotMobileSize:140,
  recordKey:'cuteDartV11RoundRecords',
  comboKey:'cuteDartBestCombo', motionKey:'cuteDartReduced',
  closeGap:30, cueMs:2000, rollMs:340, shakeMs:210, victoryMs:6500,
  confetti:42, comboStars:8, finaleStars:16,
  // Array index = streak. Higher counts use the final tier but keep counting.
  levels:Object.freeze([null, null,
    { title:'NICE COMBO!', move:'clap', bubble:'拍手！', style:'flash' },
    { title:'SUPER COMBO!', move:'wiggle', bubble:'扭一下～', style:'star' },
    { title:'ON FIRE!', move:'hop', bubble:'好燙！', style:'fire' },
    { title:'MEGA COMBO!', move:'mega', bubble:'太強啦！', style:'rainbow' },
    { title:'UNSTOPPABLE!', move:'fiesta', bubble:'停不下來！', style:'fiesta' }
  ])
});
