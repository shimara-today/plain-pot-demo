/** 物語の文。調子はここで整える。「狩り」はこの中だけで使える */
import { e } from '../entry.ts';

export const story = {
  start: e('狩りに出る', 'タイトルのボタン'),
  enrage: e('怒り狂う！', '敵が後半の動きに変わる'),
  carryNothing: e('持っていける装備はない', '引き継ぎの画面'),
  revive: e('起き上がった！', '賢者の石'),
  won: e('勝った！', '戦闘の終わり'),
  lost: e('力尽きた…', '戦闘の終わり'),
  potWin: e('狩りは成功！', '煮の結果'),
  potLose: e('力尽きた…', '煮の結果'),
  potWinNote: e('残した素材をすべて[cauldron]へ', '煮の結果'),
  potLoseNote: e('残した素材の半分だけ[cauldron]へ', '煮の結果'),
  potNothing: e('素材がなく、何も出なかった', '煮の結果'),
  finalTitle: e('3回中 {wins}回成功', '成績'),
  finalNote: e('[relic]は釜に返した。[codex]には残る（{n}/12）', '成績'),
};
