# 画面の文章の一覧

`npm run texts` で作る。直接は直さず、`src/i18n/ja/` を直して作り直す。監修が済んだ文は、3つ目の引数を `true` にする。

`{n}` には値が入り、`[block]` は用語に置き換わる。⏎ は改行。

## 用語と名前（src/i18n/ja/terms.ts、監修済み 0/75）

| 名前 | 文章 | 使う場面 | 監修 |
|---|---|---|---|
| title | 素の釜 | ゲーム名 |  |
| course | コース | 用語 |  |
| stew | 煮 | 用語 |  |
| fight | 戦 | 用語 |  |
| hp | 体力 | 用語 |  |
| durability | 耐久 | 用語 |  |
| camp | 小釜 | 用語、小釜の画面の題 |  |
| cauldron | 大釜 | 用語 |  |
| repair | 直す | 用語 |  |
| craft | 作る | 用語 |  |
| reforge | 鍛え直す | 用語 |  |
| pot | 煮込む | 用語 |  |
| style | 流儀 | 用語 |  |
| carry | 引き継ぐ | 用語 |  |
| relic | レリック | 用語 |  |
| codex | 図鑑 | 用語 |  |
| block | 守り | 印の名前 |  |
| block.about | 使ったターンの攻撃をすぐ防ぐ。ターンの終わりに消える。 | 守りの印と、遊び方 |  |
| weak | ひるみ | 印の名前 |  |
| weak.about | [block]で防がれた分だけ、次のターンの攻撃が下がる。 | ひるみの印と、遊び方 |  |
| thorns | トゲ | 印の名前 |  |
| thorns.about | 攻撃を受けるたび、相手に同じ数のダメージを返す。[fight]の間は消えない。 | トゲの印と、遊び方 |  |
| threaten | 威嚇 | 敵の予告 |  |
| threaten.about | 次の一振りが[weak]。装備か素手を1回使うと消える。 | 敵の予告の説明 |  |
| bite | かじる | 敵の予告 |  |
| bite.about | 攻撃し、そのターンに使った装備の[durability]を1減らす。素手と壊れた装備には効かない。 | 敵の予告の説明 |  |
| charge | ためる | 敵の予告 |  |
| charge.about | 力をためている。次は強い攻撃が来る。 | 敵の予告の説明 |  |
| mat.fang | 牙 | 素材 |  |
| mat.hide | 皮 | 素材 |  |
| mat.core | 核 | 素材 |  |
| enemy.slime | スライム | 敵 |  |
| enemy.wolf | オオカミ | 敵 |  |
| enemy.boar | イノシシ | 敵 |  |
| enemy.turtle | オオガメ | 敵 |  |
| enemy.lizard | 火トカゲ | 敵 |  |
| enemy.dragon | ドラゴン | 敵 |  |
| gear.sword | 剣 | 装備 |  |
| gear.shield | 盾 | 装備 |  |
| gear.wand | 杖 | 装備 |  |
| gear.spike | 棘の盾 | 装備 |  |
| gear.flame | 炎の剣 | 装備 |  |
| gear.tonic | 癒しの壺 | 装備 |  |
| gear.leather | 革巻きの剣 | 装備（鍛え直し） |  |
| gear.flint | 火打ちの剣 | 装備（鍛え直し） |  |
| gear.tusk | 牙の盾 | 装備（鍛え直し） |  |
| gear.cinder | 熾火の盾 | 装備（鍛え直し） |  |
| gear.bone | 骨の杖 | 装備（鍛え直し） |  |
| gear.pray | 祈りの杖 | 装備（鍛え直し） |  |
| gear.needle | 針山の大盾 | 装備（鍛え直し） |  |
| gear.blaze | 炎の大剣 | 装備（鍛え直し） |  |
| gear.blood | 血の壺 | 装備（鍛え直し） |  |
| gear.fist | 素手 | 装備 |  |
| style.guard | 盾の流儀 | 流儀 |  |
| style.blood | 血の流儀 | 流儀 |  |
| style.staff | 杖の流儀 | 流儀 |  |
| style.smith | 鍛冶の流儀 | 流儀 |  |
| style.fist | 拳の流儀 | 流儀 |  |
| style.last | 散り際の流儀 | 流儀 |  |
| series.fang | 牙 | レリックの系統 |  |
| series.hide | 皮 | レリックの系統 |  |
| series.core | 核 | レリックの系統 |  |
| series.mix | 混ざり | レリックの系統 |  |
| relic.fang1 | 牙の首飾り | レリック |  |
| relic.fang2 | 血を吸う牙 | レリック |  |
| relic.fang3 | 竜の牙 | レリック |  |
| relic.hide1 | 毛皮の胴着 | レリック |  |
| relic.hide2 | 狩人の革袋 | レリック |  |
| relic.hide3 | 鱗の外套 | レリック |  |
| relic.core1 | 火種 | レリック |  |
| relic.core2 | 熾火の輪 | レリック |  |
| relic.core3 | 心臓炉 | レリック |  |
| relic.mix1 | 継ぎはぎ人形 | レリック |  |
| relic.mix2 | 錬金術師の匙 | レリック |  |
| relic.mix3 | 賢者の石 | レリック |  |

## 効果と遊び方の説明（src/i18n/ja/rules.ts、監修済み 0/41）

| 名前 | 文章 | 使う場面 | 監修 |
|---|---|---|---|
| help.title0 | [course]の最初に[style]を選ぶ。 | タイトルの遊び方 |  |
| help.title1 | 装備を1つ使うと、敵も動く。使うたびに[durability]が減る。 | タイトルの遊び方 |  |
| help.title2 | 素材は[camp]で使うか、残して[cauldron]へ。残すほど良い[relic]が出る。 | タイトルの遊び方 |  |
| help.title3 | 7[fight]で1[stew]、3[stew]で1[course]。敵は[stew]ごとに強くなる。 | タイトルの遊び方 |  |
| help.title4 | [course]が終わると[relic]はなくなり、[codex]にだけ残る。 | タイトルの遊び方 |  |
| help.battle1 | 敵を選び、使う装備を押す。敵の上に、次の行動が出ている。 | 戦闘の遊び方 |  |
| help.battle2 | 演出の途中で押すと早送り。 | 戦闘の遊び方 |  |
| help.camp.repairSame | 同じ素材{n}つで装備を1つ[repair]。 | 小釜の遊び方（素材が2つ要る時） |  |
| help.camp.repairOne | 素材{n}つで装備を1つ[repair]。 | 小釜の遊び方（素材が1つで済む時） |  |
| help.camp.bonus | 最大[durability]も{n}増える。 | 小釜の遊び方 |  |
| help.camp.craft | 違う素材2つで新しい装備を[craft]。 | 小釜の遊び方 |  |
| help.camp.reforge | 装備に合わない素材を同じ数使うと、[reforge]（別の装備に変わる。1回だけ）。 | 小釜の遊び方 |  |
| help.camp.release | 装備を捨てる、入れ替えると、残りの[durability]+1だけ[hp]が戻る。 | 小釜の遊び方 |  |
| help.camp.edit | 素材を入れずに装備を押すと、並べ替えと、捨てることができる。 | 小釜の遊び方 |  |
| help.camp.keep | 使わずに残した素材は、[stew]の最後に[cauldron]へ入る。 | 小釜の遊び方 |  |
| pot.rest | 入れなかった素材は消える。 | 煮込む画面 |  |
| carry.note | 最初の装備に加わる。[durability]はそのまま。 | 引き継ぎの画面 |  |
| codex.about | 前のコースで手に入れた。今は使えないが、[codex]に残っている。 | 図鑑の印の説明 |  |
| eff.atk | 攻撃{n} | 装備の効果 |  |
| eff.all | 全体に{n} | 装備の効果 |  |
| eff.block | [block]{n} | 装備の効果 |  |
| eff.heal | 回復{n} | 装備の効果 |  |
| eff.thorns | [thorns]+{n} | 装備の効果 |  |
| style.guard.about | [block]のある装備の[block]+{block}。[fight]の始めに[thorns]{thorns}。 | 流儀の効果 |  |
| style.blood.about | 装備で攻撃するたび[hp]+{heal}。最大[hp]-{down}。 | 流儀の効果 |  |
| style.staff.about | 全体への攻撃+{n}。 | 流儀の効果 |  |
| style.smith.about | [repair]、[reforge]たびに、最大[durability]がさらに+{n}。 | 流儀の効果 |  |
| style.fist.about | 素手の攻撃+{n}。装備の枠は{slots}つ。 | 流儀の効果 |  |
| style.last.about | 装備が壊れる一振りは、効果が{n}倍。 | 流儀の効果 |  |
| relic.fang1.about | 攻撃のダメージ+1 | レリックの効果 |  |
| relic.fang2.about | 敵を倒すと[hp]+3 | レリックの効果 |  |
| relic.fang3.about | [fight]ごとに最初の攻撃が2倍 | レリックの効果 |  |
| relic.hide1.about | 最大[hp]+6 | レリックの効果 |  |
| relic.hide2.about | [stew]の最初に牙、皮、核を1つずつ持つ | レリックの効果 |  |
| relic.hide3.about | 受ける攻撃-1 | レリックの効果 |  |
| relic.core1.about | [stew]の最初に核を2つ持つ | レリックの効果 |  |
| relic.core2.about | [camp]で[craft]装備の[durability]が5になる | レリックの効果 |  |
| relic.core3.about | [repair]素材が1つで済む | レリックの効果 |  |
| relic.mix1.about | 最初の装備の[durability]+1 | レリックの効果 |  |
| relic.mix2.about | 勝つたびに素材がもう1つ出る | レリックの効果 |  |
| relic.mix3.about | 1回だけ[hp]半分で起き上がる | レリックの効果 |  |

## ボタン、見出し、数の表示（src/i18n/ja/ui.ts、監修済み 0/79）

| 名前 | 文章 | 使う場面 | 監修 |
|---|---|---|---|
| rotate | 横向きにしてください | 縦向きの端末 |  |
| resume | 続きから⏎{stew}煮目　{fight}戦目 | タイトル |  |
| nextStew | 次の[stew]へ⏎{n}煮目 | タイトル、結果 |  |
| restart | 最初から | タイトル |  |
| restartSure | 今の[course]を捨てる⏎もう一度押す | タイトル |  |
| relicsButton | [relic] {n}/3 | ボタン |  |
| codexButton | [codex] {n}/12 | ボタン |  |
| record | [stew] {plays}回　成功 {wins}回 | タイトル |  |
| help | ？ | 遊び方のボタン |  |
| howto | 遊び方 | タイトル |  |
| closeHint | 押すと閉じる | 重ねた説明 |  |
| noSave | このブラウザでは保存できません。閉じると記録が消えます。 | タイトル |  |
| toTitle | タイトル | ボタン |  |
| back | 戻る | ボタン |  |
| stewOf | {n}煮目 | 戦闘、結果 |  |
| fightOf | {n}戦目/{all} | 戦闘、小釜 |  |
| turn | {n}ターン目 | 戦闘 |  |
| hpOf | [hp] {hp}/{max} | 戦闘、小釜 |  |
| blockN | [block] {n} | 戦闘の演出 |  |
| attack | 攻撃 {v} | 敵の予告 |  |
| attackTimes | 攻撃 {v}×{n} | 敵の予告（連続攻撃） |  |
| biteOf | [bite] {v} | 敵の予告 |  |
| threatenOf | [threaten] {v} | 敵の予告と演出 |  |
| thornsUp | [thorns]+{n} | 戦闘の演出 |  |
| bitten | かじられた | 戦闘の演出 |  |
| guard | 守る {v} | 敵の予告と演出 |  |
| weakened | [weak] -{n} | 戦闘の演出 |  |
| broken | 壊れた | 戦闘の演出、装備の札 |  |
| blocked | 防いだ | 戦闘の演出 |  |
| healed | +{n} | 戦闘の演出 |  |
| campEmpty | 素材を選んで入れる | 小釜 |  |
| campMore | もう1つ入れる | 小釜 |  |
| campRepair | 下から装備を選ぶ⏎緑は[repair]、青は[reforge] | 小釜 |  |
| campCannotRepair | この素材で[repair]装備も、[reforge]装備もない | 小釜 |  |
| reforgeButton | [reforge] | 小釜のボタンと、装備の札 |  |
| reforgeTo | {from}を{to}に | 鍛え直しの見本 |  |
| releaseHeal | 捨てると[hp]+{n} | 装備の編集 |  |
| swapHeal | 入れ替えた装備の分、[hp]が戻る | 小釜 |  |
| campMake | {name}を作る | 小釜のボタン |  |
| campReplace | 枠がいっぱい⏎下から入れ替える装備を選ぶ | 小釜 |  |
| durabilityMax | [durability]{max} | 装備の説明 |  |
| durabilityOf | [durability]{d}/{max} | 装備の説明 |  |
| left | 左へ | 装備の並べ替え |  |
| right | 右へ | 装備の並べ替え |  |
| discard | 捨てる | 装備の編集 |  |
| discardSure | 本当に⏎捨てる | 装備の編集 |  |
| loot | 獲得 | 小釜 |  |
| forecast | 今の残りを[cauldron]に入れると | 小釜の見込み |  |
| forecastAfter | 使った後の残りを[cauldron]に入れると | 小釜の見込み |  |
| forecastNone | 何も出ない | 小釜の見込み |  |
| nextFoe | 次の敵 | 小釜 |  |
| leave | 次の⏎戦いへ | 小釜のボタン |  |
| emptySlot | 空き | 装備の枠 |  |
| relicFirst | [codex]に新しく載った | 結果 |  |
| relicNew | この[course]で初めて | 結果 |  |
| relicOwned | すでに持っている | 結果 |  |
| stats | {turns}ターン　直した {repair}　作った {craft}　壊れた {broke} | 結果 |  |
| resumePot | 続きから⏎{stew}煮目　[pot] | タイトル |  |
| styleTitle | [style]を選ぶ | 流儀の画面、タイトル |  |
| styleStart | この[style]で始める | 流儀の画面 |  |
| styleGear | 最初の装備 | 流儀の画面 |  |
| potTitle | [pot]素材を選ぶ | 煮込む画面 |  |
| potConfirm | [pot] | 煮込む画面のボタン |  |
| minus | - | 煮込む画面 |  |
| plus | + | 煮込む画面 |  |
| carryTitle | [carry]装備を選ぶ | 引き継ぎの画面 |  |
| carryCount | {k}/{n}つ | 引き継ぎの画面 |  |
| carryHp | [hp] {from}から{to}へ | 引き継ぎの画面 |  |
| toFinal | 成績を見る | 結果、タイトル |  |
| finalStew | {n}煮目 | 成績 |  |
| finalWin | 成功 | 成績 |  |
| finalLose | {fight}戦目で力尽きた | 成績 |  |
| finalTurns | {n}ターン | 成績 |  |
| finalNoRelic | [relic]なし | 成績 |  |
| newCourse | 新しい[course]を始める | 成績、タイトル |  |
| relicsNote | 3つまで装備。次の[stew]から効く | レリックの画面 |  |
| relicsUsing | この[stew]で効いている[relic] | 戦闘、小釜 |  |
| unknown | ？？？ | レリックの画面 |  |
| relicKind | {series}系 | レリックの札 |  |

## 物語の文（src/i18n/ja/story.ts、監修済み 0/13）

| 名前 | 文章 | 使う場面 | 監修 |
|---|---|---|---|
| start | 狩りに出る | タイトルのボタン |  |
| enrage | 怒り狂う！ | 敵が後半の動きに変わる |  |
| carryNothing | 持っていける装備はない | 引き継ぎの画面 |  |
| revive | 起き上がった！ | 賢者の石 |  |
| won | 勝った！ | 戦闘の終わり |  |
| lost | 力尽きた… | 戦闘の終わり |  |
| potWin | 狩りは成功！ | 煮の結果 |  |
| potLose | 力尽きた… | 煮の結果 |  |
| potWinNote | 残した素材をすべて[cauldron]へ | 煮の結果 |  |
| potLoseNote | 残した素材の半分だけ[cauldron]へ | 煮の結果 |  |
| potNothing | 素材がなく、何も出なかった | 煮の結果 |  |
| finalTitle | 3回中 {wins}回成功 | 成績 |  |
| finalNote | [relic]は釜に返した。[codex]には残る（{n}/12） | 成績 |  |
