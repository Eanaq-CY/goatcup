// Suche in der Emoji-Auswahl: deutsche Begriffe von Hand, dazu englische Unicode-Namen und Ländernamen für Flaggen.
// Zeile: Begriffe | passende Emojis (beste zuerst). Umlaute als ae/oe/ue/ss – beim Suchen geht beides.
const DE = `lachen lustig witzig haha spass|😂 🤣 😆 😅 😄 😁 😃 😀 😹
weinen traurig heulen traene|😢 😭 🥲 😿 😥 😞 😔 🥺 ☹️ 🙁 💧
herz liebe verliebt|❤️ 😍 🥰 😘 🩷 🧡 💛 💚 💙 🩵 💜 🖤 🩶 🤍 🤎 💕 💞 💓 💗 💖 💘 💝 💟 ❣️ ❤️‍🔥 ❤️‍🩹 😻 🫶 💌 💑 ♥️
gebrochen liebeskummer|💔
kuss kuessen|😘 😗 😙 😚 💋 💏 😽
wuetend boese sauer wut aerger|😡 😠 🤬 😤 👿 😾 💢
ueberrascht erstaunt wow schock geschockt|😮 😲 😯 😱 🤯 😳 🙀
angst erschrocken panik schreien|😱 😨 😰 😧 👻 🙀
cool sonnenbrille|😎 🕶️ 🆒
zwinkern|😉 😜
denken nachdenken ueberlegen hm|🤔 🧐 💭
muede schlafen schlaf gaehnen langweilig|😴 🥱 😪 💤 😫 😩 🛌 🫩
krank kotzen uebel erkaeltet fieber|🤢 🤮 🤒 🤕 😷 🤧 🦠 🌡️
kalt frieren winter eis|🥶 ❄️ ⛄ ☃️ 🧊 🌨️ 🧣
heiss schwitzen hitze|🥵 😅 🔥 ♨️ ☀️
party feiern feier geburtstag|🥳 🎉 🎊 🎂 🎈 🎁 🍾 🥂 🪩 🪅
augenrollen genervt|🙄 😒 😑 😮‍💨
peinlich verlegen rot|😳 🫣 😅 🤭 🙈
psst leise still ruhe|🤫 🤐 🔇 😶
luegen luege|🤥 🧢
clown pechvogel|🤡 🎪
teufel hoelle|😈 👿 👹 🔥
engel heilig|😇 👼
tot tod totenkopf schaedel skelett|💀 ☠️ ⚰️ 🪦 😵
geist gespenst halloween|👻 🎃 🧛 🧟
kacke scheisse haufen|💩 🚽 🧻
roboter|🤖
alien ausserirdischer ufo|👽 👾 🛸
salut salutieren respekt|🫡 🙇
umarmung umarmen|🤗 🫂
schmelzen|🫠
nerd streber|🤓 👓 📚
geld reich euro dollar|🤑 💰 💸 💶 💵 💷 💴 🪙 💳
daumen hoch gut super like ja|👍 👌 ✅ 💯
daumen runter schlecht dislike nein|👎 ❌ 🙅 🚫
klatschen applaus beifall bravo|👏 🙌
beten bitte danke hoffen|🙏 📿 🛐
hand winken hallo tschuess|👋 ✋ 🤚 🖐️ 🤝 🫱 🫲
handschlag deal einverstanden|🤝
faust boxen schlag|👊 ✊ 🤛 🤜 🥊
mittelfinger stinkefinger|🖕
frieden sieg peace|✌️ ☮️ 🕊️
glueck daumen druecken|🤞 🍀 ☘️ 🐞 🎲
rock metal|🤘 🎸
italienisch was|🤌
stark muskel kraft training|💪 🦾 🏋️ 🏋️‍♂️ 🏋️‍♀️
zeigen finger|👉 👈 👆 👇 ☝️ 🫵
schreiben stift|✍️ ✏️ 🖊️ 🖋️ 📝 🖍️
auge augen gucken sehen schauen|👀 👁️ 🫣 🔍 👓
gehirn schlau klug|🧠 🤓 🎓
mund zunge lippen|👄 👅 😛 😝 😜 🤪 💋
ohr hoeren|👂 🦻 🎧
nase|👃 🐽
fuss bein tritt|🦶 🦵 👣
zahn zaehne grinsen|🦷 😁 😬 😀 🪥
baby kind schwanger|👶 🧒 👧 👦 🍼 🤰 🚼
mann|👨 👱‍♂️ 🧔‍♂️ 👴 🤵 🕺 🚹
frau|👩 👱‍♀️ 👵 👰 💃 🚺
bart|🧔 🧔‍♂️ 🧔‍♀️ 🪒
opa oma alt|👴 👵 🧓
familie eltern|👪 👨‍👩‍👧 👨‍👩‍👦 👨‍👩‍👧‍👦
polizei blaulicht|👮 🚓 🚔 🚨
koch kochen|🧑‍🍳 👨‍🍳 👩‍🍳 🍳 🥘
arzt doktor krankenhaus medizin|🧑‍⚕️ 👨‍⚕️ 👩‍⚕️ 🏥 💊 💉 🩺 🩹 🚑
feuerwehr|🧑‍🚒 👨‍🚒 👩‍🚒 🚒 🧯
bauer landwirt|🧑‍🌾 👨‍🌾 👩‍🌾 🚜 🌾
lehrer schule|🧑‍🏫 👨‍🏫 👩‍🏫 🏫 📚 🎒 ✏️
koenig krone koenigin prinz prinzessin|👑 🤴 👸 🫅
held superheld|🦸 🦸‍♂️ 🦸‍♀️ 🦹
zauberer magie zauberstab|🧙 🪄 🔮 🎩
weihnachten weihnachtsmann nikolaus|🎅 🤶 🎄 🎁 🧑‍🎄 ⭐ 🦌 🔔
ninja|🥷
achselzucken egal keine ahnung schulterzucken|🤷 🤷‍♂️ 🤷‍♀️
facepalm hand gesicht|🤦 🤦‍♂️ 🤦‍♀️
tanzen tanz|💃 🕺 👯 🩰
laufen rennen joggen|🏃 🏃‍♂️ 🏃‍♀️ 🚶 👟 💨
ziege bock goat|🐐 🐏 🐑
hund|🐶 🐕 🐩 🦮 🐕‍🦺 🌭 🐾
katze|🐱 🐈 🐈‍⬛ 😺 😸 😹 😻 😼 😽 🙀 😿 😾
affe|🐵 🙈 🙉 🙊 🐒 🦍 🦧
loewe tiger|🦁 🐯 🐅 🐆
baer panda koala|🐻 🐼 🐻‍❄️ 🐨 🧸
schwein sau|🐷 🐽 🐖 🐗 🥓
kuh rind stier|🐮 🐄 🐂 🐃
pferd einhorn esel|🐴 🐎 🏇 🦄 🫏 🦓
maus ratte hamster|🐭 🐁 🐀 🐹
hase kaninchen ostern|🐰 🐇 🥚 🐣
fuchs wolf|🦊 🐺 🦝
frosch kroete|🐸
huhn henne hahn kueken|🐔 🐓 🐣 🐤 🐥 🍗
vogel adler eule ente taube papagei|🐦 🦅 🦉 🦆 🕊️ 🦜 🦢 🦩 🐧 🦚 🐦‍⬛
pinguin|🐧
schlange schildkroete echse krokodil|🐍 🐢 🦎 🐊
dinosaurier dino drache|🦖 🦕 🐉 🐲
fisch hai wal delfin|🐟 🐠 🐡 🦈 🐳 🐋 🐬 🎣 🍣
krake tintenfisch qualle krebs hummer|🐙 🦑 🪼 🦀 🦞 🦐
biene spinne kaefer insekt fliege muecke ameise|🐝 🕷️ 🕸️ 🐞 🪲 🐛 🪰 🦟 🐜 🪳 🦗
schmetterling|🦋
schnecke wurm|🐌 🪱
elefant nashorn giraffe nilpferd|🐘 🦣 🦏 🦒 🦛
kamel lama|🐪 🐫 🦙
hirsch reh elch|🦌 🫎
blume rose tulpe bluete|🌹 🌷 🌸 🌺 🌻 🌼 💐 🥀 🪻 🪷
baum wald palme|🌳 🌲 🌴 🎄 🪵 🪾
pflanze blatt kraut|🌱 🌿 🍃 🍂 🍁 🪴 🌵
pilz|🍄 🍄‍🟫
sonne sommer sonnig|☀️ 🌞 🌤️ 🌅 😎 🏖️
mond nacht|🌙 🌛 🌜 🌝 🌚 🌕 🌑 🌃
stern sterne|⭐ 🌟 ✨ 💫 🤩 🌠
erde welt globus|🌍 🌎 🌏 🌐 🗺️
feuer flamme brennen|🔥 ❤️‍🔥 🧯 🧨 🚒 🐦‍🔥
wasser tropfen welle meer|💧 💦 🌊 🚰 🏖️
regen regenschirm gewitter blitz wetter|🌧️ ☔ ☂️ ⛈️ 🌩️ ⚡ 🌦️ 🌈
regenbogen|🌈 🏳️‍🌈
schnee schneemann|❄️ 🌨️ ☃️ ⛄ 🎿 🏂
wolke wind nebel sturm|☁️ 🌬️ 💨 🌫️ 🌪️
explosion bombe knall boom|💥 💣 🧨 🤯
essen hunger lecker restaurant|😋 🍽️ 🍴 🤤 🍕 🍔
apfel|🍎 🍏
obst banane birne orange zitrone traube erdbeere kirsche melone ananas|🍌 🍐 🍊 🍋 🍇 🍓 🍒 🍉 🍈 🍍 🥝 🥭 🫐
pfirsich po hintern arsch|🍑
aubergine|🍆
gemuese tomate karotte gurke mais salat brokkoli|🥦 🍅 🥕 🥒 🌽 🥬 🥗 🫑 🫛
chili scharf|🌶️ 🥵
kartoffel pommes|🥔 🍟
zwiebel knoblauch|🧅 🧄
brot broetchen brezel bretzel baguette|🍞 🥖 🥐 🥨 🥯 🥪
kaese|🧀
ei eier|🥚 🍳
fleisch steak schinken speck wurst|🥩 🍖 🍗 🥓 🌭
burger hamburger|🍔
pizza|🍕
doener kebab taco wrap|🥙 🌮 🌯 🧆
nudeln spaghetti suppe|🍝 🍜 🍲 🥣
sushi reis|🍣 🍱 🍙 🍚 🍘
kuchen torte muffin|🎂 🍰 🧁 🥧
suess schokolade keks donut bonbon lolli|🍫 🍪 🍩 🍬 🍭 🍮 🍯
eis eiscreme|🍦 🍨 🍧
popcorn kino film|🍿 🎬 🎥 🎞️ 🎦
salz salzig|🧂
nuss|🥜 🌰
bier prost saufen trinken anstossen|🍺 🍻 🥂 🍾 🥴
wein sekt champagner alkohol cocktail schnaps whisky|🍷 🍾 🥂 🍸 🍹 🥃 🍶
kaffee tee|☕ 🍵 🫖
milch saft limo cola getraenk|🥛 🧃 🥤 🧋 🧉
fussball ball tor|⚽ 🥅 🏟️ 👟
basketball|🏀 ⛹️
tennis tischtennis padel badminton|🎾 🏓 🏸
sport volleyball handball rugby baseball football|🏐 🤾 🏉 ⚾ 🏈 🏒 🏑
golf|⛳ 🏌️
kegeln bowling billard dart zielscheibe treffer|🎳 🎱 🎯
pokal sieger gewinner gewonnen champion|🏆 🥇 🏅 👑 🥳
medaille erster zweiter dritter gold silber bronze|🥇 🥈 🥉 🏅 🎖️
zocken gaming controller konsole spiel videospiel|🎮 🕹️ 👾 🎲 🧩
wuerfel karten gluecksspiel casino|🎲 🃏 🎰 ♠️ ♥️ ♦️ ♣️
schach|♟️
schwimmen surfen|🏊 🏄 🤽 🤿
fahrrad rad|🚴 🚲 🚵
ski snowboard|⛷️ 🎿 🏂
angeln|🎣
musik noten lied singen mikrofon mikro|🎵 🎶 🎤 🎙️ 🎼 🎧
gitarre klavier trommel trompete geige|🎸 🎹 🥁 🎺 🎻 🎷 🪕
kunst malen|🎨 🖌️ 🖼️
theater|🎭
auto|🚗 🚙 🏎️ 🚕 🚘
bus zug bahn|🚌 🚆 🚂 🚄 🚇 🚋 🚉
lkw transporter|🚚 🚛 🛻
motorrad roller|🏍️ 🛵 🛴
flugzeug fliegen urlaub reise|✈️ 🛫 🛬 🧳 🏝️ 🏖️ 🚁
rakete weltraum all|🚀 🪐 🛰️ 👨‍🚀 👩‍🚀 🧑‍🚀 🌌
schiff boot anker|🚢 ⛵ 🚤 🛥️ ⚓ 🛶
ampel baustelle stau|🚦 🚥 🚧 👷
haus zuhause|🏠 🏡 🏘️ 🏚️
kirche moschee tempel|⛪ 🕌 🕍 🛕 🕋 ⛩️
schloss burg|🏰 🏯 🔒 🔐
berg zelt camping|⛰️ 🏔️ 🗻 🏕️ ⛺ 🌋
strand insel|🏖️ 🏝️ ⛱️
feuerwerk silvester|🎆 🎇 🧨 🎉 🥂
uhr zeit wecker stoppuhr|⌚ ⏰ ⏱️ ⏲️ 🕰️ ⌛ ⏳ 🕐
handy telefon anruf|📱 📲 📞 ☎️ 🤙 📵
computer laptop tastatur|💻 🖥️ ⌨️ 🖱️ 🧑‍💻 👨‍💻 👩‍💻
kamera foto bild video|📷 📸 📹 🎥 🖼️
fernseher tv radio|📺 📻
lampe licht idee gluehbirne|💡 🔦 🕯️
batterie akku strom stecker|🔋 🪫 🔌 ⚡
werkzeug hammer schraube saege|🔨 🔧 🪛 🛠️ 🔩 🪚 🧰 ⚙️
messer schwert waffe pistole axt|🔪 🗡️ ⚔️ 🔫 🪓 🛡️ 🏹
zigarette rauchen|🚬 🚭
diamant ring edelstein hochzeit heirat|💎 💍 👰 🤵 💒
schluessel|🔑 🗝️ 🔐
tuer fenster|🚪 🪟
bett sofa couch stuhl|🛏️ 🛋️ 🪑 🛌
toilette klo bad dusche seife putzen|🚽 🧻 🚿 🛁 🧼 🧹 🧽
geschenk|🎁 🎀 💝
brief mail post paket|✉️ 📧 📩 📨 📦 📮 📬
buch lesen zeitung|📖 📚 📕 📰 🗞️
kalender datum termin|📅 📆 🗓️
diagramm statistik chart|📈 📉 📊
muell papierkorb|🗑️ 🚮
einkaufen einkaufswagen tasche|🛒 🛍️ 👜 👛
kleidung schuhe hose shirt kleid hut muetze kappe|👕 👖 👟 👞 👠 👗 🎩 🧢 👒 🧦 🧤
brille|👓 🕶️ 🥽 🤓
haken richtig ok|✅ ✔️ ☑️ 👌 🆗
kreuz falsch|❌ ❎ ✖️ ✝️
hundert|💯
frage fragezeichen|❓ ❔ ⁉️ 🤔 🤷
ausrufezeichen achtung warnung|❗ ❕ ‼️ ⚠️ 🚨
stopp verboten halt|🛑 ⛔ 🚫 ✋
pfeil links rechts oben unten|⬅️ ➡️ ⬆️ ⬇️ ↩️ ↪️ 🔙 🔜 🔝
zahl nummer|0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢
eins|1️⃣ 🥇 ☝️
zwei|2️⃣ 🥈 ✌️
drei|3️⃣ 🥉
rot|🔴 🟥 ❤️ 🟠
gruen|🟢 🟩 💚 ✅
blau|🔵 🟦 💙 🩵
gelb|🟡 🟨 💛 ⚠️
schwarz|⚫ ⬛ 🖤
weiss|⚪ ⬜ 🤍
lila violett|🟣 🟪 💜
karte rote gelbe|🟥 🟨 🃏 💳
sternzeichen horoskop|♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ ⛎
laut lautsprecher ton megafon|🔊 📢 📣 🔔 🔉
sprechblase reden chat|💬 🗨️ 🗯️ 🗣️ 💭
flagge fahne|🏁 🚩 🏳️ 🏴 🏳️‍🌈 🏴‍☠️ 🇩🇪
pirat|🏴‍☠️ 🦜 ☠️
england|🏴󠁧󠁢󠁥󠁮󠁧󠁿 🇬🇧
schottland|🏴󠁧󠁢󠁳󠁣󠁴󠁿
wales|🏴󠁧󠁢󠁷󠁬󠁳󠁿
tuerkei|🇹🇷
deutschland|🇩🇪`;
const EN = `‼ double exclamation mark
⁉ exclamation question mark
™ trade mark sign
↔ left right arrow
↕ up down arrow
↖ north west arrow
↗ north east arrow
↘ south east arrow
↙ south west arrow
↩ leftwards arrow with hook
↪ rightwards arrow with hook
⌚ watch
⌛ hourglass
⌨ keyboard
⏏ eject symbol
⏩ black right-pointing double triangle
⏪ black left-pointing double triangle
⏫ black up-pointing double triangle
⏬ black down-pointing double triangle
⏭ black right-pointing double triangle with vertical bar
⏮ black left-pointing double triangle with vertical bar
⏯ black right-pointing triangle with double vertical bar
⏰ alarm clock
⏱ stopwatch
⏲ timer clock
⏳ hourglass with flowing sand
⏸ double vertical bar
⏹ black square for stop
⏺ black circle for record
Ⓜ circled latin capital letter m
▪ black small square
▫ white small square
▶ black right-pointing triangle
◀ black left-pointing triangle
◻ white medium square
◼ black medium square
◽ white medium small square
◾ black medium small square
☀ black sun with rays
☁ cloud
☂ umbrella
☃ snowman
☄ comet
☎ black telephone
☑ ballot box with check
☔ umbrella with rain drops
☕ hot beverage
☘ shamrock
☝ white up pointing index
☠ skull and crossbones
☢ radioactive sign
☣ biohazard sign
☦ orthodox cross
☪ star and crescent
☮ peace symbol
☯ yin yang
☸ wheel of dharma
☹ white frowning face
☺ white smiling face
♀ female sign
♂ male sign
♈ aries
♉ taurus
♊ gemini
♋ cancer
♌ leo
♍ virgo
♎ libra
♏ scorpius
♐ sagittarius
♑ capricorn
♒ aquarius
♓ pisces
♟ black chess pawn
♠ black spade suit
♣ black club suit
♥ black heart suit
♦ black diamond suit
♨ hot springs
♻ black universal recycling symbol
♾ permanent paper sign
♿ wheelchair symbol
⚒ hammer and pick
⚓ anchor
⚔ crossed swords
⚕ staff of aesculapius
⚖ scales
⚗ alembic
⚙ gear
⚛ atom symbol
⚜ fleur-de-lis
⚠ warning sign
⚡ high voltage sign
⚧ male with stroke and male and female sign
⚪ medium white circle
⚫ medium black circle
⚰ coffin
⚱ funeral urn
⚽ soccer ball
⚾ baseball
⛄ snowman without snow
⛅ sun behind cloud
⛈ thunder cloud and rain
⛎ ophiuchus
⛏ pick
⛑ helmet with white cross
⛓ chains
⛔ no entry
⛩ shinto shrine
⛪ church
⛰ mountain
⛱ umbrella on ground
⛲ fountain
⛳ flag in hole
⛴ ferry
⛵ sailboat
⛷ skier
⛸ ice skate
⛹ person with ball
⛺ tent
⛽ fuel pump
✂ black scissors
✅ white heavy check mark
✈ airplane
✉ envelope
✊ raised fist
✋ raised hand
✌ victory hand
✍ writing hand
✏ pencil
✒ black nib
✔ heavy check mark
✖ heavy multiplication x
✝ latin cross
✡ star of david
✨ sparkles
✳ eight spoked asterisk
✴ eight pointed black star
❄ snowflake
❇ sparkle
❌ cross mark
❎ negative squared cross mark
❓ black question mark ornament
❔ white question mark ornament
❕ white exclamation mark ornament
❗ heavy exclamation mark symbol
❣ heavy heart exclamation mark ornament
❤ heavy black heart
➕ heavy plus sign
➖ heavy minus sign
➗ heavy division sign
➡ black rightwards arrow
➰ curly loop
➿ double curly loop
⤴ arrow pointing rightwards then curving upwards
⤵ arrow pointing rightwards then curving downwards
⬅ leftwards black arrow
⬆ upwards black arrow
⬇ downwards black arrow
⬛ black large square
⬜ white large square
⭐ white medium star
⭕ heavy large circle
〽 part alternation mark
㊗ circled ideograph congratulation
㊙ circled ideograph secret
🀄 mahjong tile red dragon
🃏 playing card black joker
🅰 negative squared latin capital letter a
🅱 negative squared latin capital letter b
🅾 negative squared latin capital letter o
🅿 negative squared latin capital letter p
🆎 negative squared ab
🆑 squared cl
🆒 squared cool
🆓 squared free
🆔 squared id
🆕 squared new
🆖 squared ng
🆗 squared ok
🆘 squared sos
🆙 squared up with exclamation mark
🆚 squared vs
🈁 squared katakana koko
🈂 squared katakana sa
🈚 squared cjk unified ideograph-7121
🈯 squared cjk unified ideograph-6307
🈲 squared cjk unified ideograph-7981
🈳 squared cjk unified ideograph-7a7a
🈴 squared cjk unified ideograph-5408
🈵 squared cjk unified ideograph-6e80
🈶 squared cjk unified ideograph-6709
🈷 squared cjk unified ideograph-6708
🈸 squared cjk unified ideograph-7533
🈹 squared cjk unified ideograph-5272
🈺 squared cjk unified ideograph-55b6
🉐 circled ideograph advantage
🉑 circled ideograph accept
🌀 cyclone
🌁 foggy
🌂 closed umbrella
🌃 night with stars
🌄 sunrise over mountains
🌅 sunrise
🌆 cityscape at dusk
🌇 sunset over buildings
🌈 rainbow
🌉 bridge at night
🌊 water wave
🌋 volcano
🌌 milky way
🌍 earth globe europe-africa
🌎 earth globe americas
🌏 earth globe asia-australia
🌐 globe with meridians
🌑 new moon symbol
🌒 waxing crescent moon symbol
🌓 first quarter moon symbol
🌔 waxing gibbous moon symbol
🌕 full moon symbol
🌖 waning gibbous moon symbol
🌗 last quarter moon symbol
🌘 waning crescent moon symbol
🌙 crescent moon
🌚 new moon with face
🌛 first quarter moon with face
🌜 last quarter moon with face
🌝 full moon with face
🌞 sun with face
🌟 glowing star
🌠 shooting star
🌡 thermometer
🌤 white sun with small cloud
🌥 white sun behind cloud
🌦 white sun behind cloud with rain
🌧 cloud with rain
🌨 cloud with snow
🌩 cloud with lightning
🌪 cloud with tornado
🌫 fog
🌬 wind blowing face
🌭 hot dog
🌮 taco
🌯 burrito
🌰 chestnut
🌱 seedling
🌲 evergreen tree
🌳 deciduous tree
🌴 palm tree
🌵 cactus
🌶 hot pepper
🌷 tulip
🌸 cherry blossom
🌹 rose
🌺 hibiscus
🌻 sunflower
🌼 blossom
🌽 ear of maize
🌾 ear of rice
🌿 herb
🍀 four leaf clover
🍁 maple leaf
🍂 fallen leaf
🍃 leaf fluttering in wind
🍄 mushroom
🍅 tomato
🍆 aubergine
🍇 grapes
🍈 melon
🍉 watermelon
🍊 tangerine
🍋 lemon
🍌 banana
🍍 pineapple
🍎 red apple
🍏 green apple
🍐 pear
🍑 peach
🍒 cherries
🍓 strawberry
🍔 hamburger
🍕 slice of pizza
🍖 meat on bone
🍗 poultry leg
🍘 rice cracker
🍙 rice ball
🍚 cooked rice
🍛 curry and rice
🍜 steaming bowl
🍝 spaghetti
🍞 bread
🍟 french fries
🍠 roasted sweet potato
🍡 dango
🍢 oden
🍣 sushi
🍤 fried shrimp
🍥 fish cake with swirl design
🍦 soft ice cream
🍧 shaved ice
🍨 ice cream
🍩 doughnut
🍪 cookie
🍫 chocolate bar
🍬 candy
🍭 lollipop
🍮 custard
🍯 honey pot
🍰 shortcake
🍱 bento box
🍲 pot of food
🍳 cooking
🍴 fork and knife
🍵 teacup without handle
🍶 sake bottle and cup
🍷 wine glass
🍸 cocktail glass
🍹 tropical drink
🍺 beer mug
🍻 clinking beer mugs
🍼 baby bottle
🍽 fork and knife with plate
🍾 bottle with popping cork
🍿 popcorn
🎀 ribbon
🎁 wrapped present
🎂 birthday cake
🎃 jack-o-lantern
🎄 christmas tree
🎅 father christmas
🎆 fireworks
🎇 firework sparkler
🎈 balloon
🎉 party popper
🎊 confetti ball
🎋 tanabata tree
🎌 crossed flags
🎍 pine decoration
🎎 japanese dolls
🎏 carp streamer
🎐 wind chime
🎑 moon viewing ceremony
🎒 school satchel
🎓 graduation cap
🎖 military medal
🎗 reminder ribbon
🎙 studio microphone
🎚 level slider
🎛 control knobs
🎞 film frames
🎟 admission tickets
🎠 carousel horse
🎡 ferris wheel
🎢 roller coaster
🎣 fishing pole and fish
🎤 microphone
🎥 movie camera
🎦 cinema
🎧 headphone
🎨 artist palette
🎩 top hat
🎪 circus tent
🎫 ticket
🎬 clapper board
🎭 performing arts
🎮 video game
🎯 direct hit
🎰 slot machine
🎱 billiards
🎲 game die
🎳 bowling
🎴 flower playing cards
🎵 musical note
🎶 multiple musical notes
🎷 saxophone
🎸 guitar
🎹 musical keyboard
🎺 trumpet
🎻 violin
🎼 musical score
🎽 running shirt with sash
🎾 tennis racquet and ball
🎿 ski and ski boot
🏀 basketball and hoop
🏁 chequered flag
🏂 snowboarder
🏃 runner
🏄 surfer
🏅 sports medal
🏆 trophy
🏇 horse racing
🏈 american football
🏉 rugby football
🏊 swimmer
🏋 weight lifter
🏌 golfer
🏍 racing motorcycle
🏎 racing car
🏏 cricket bat and ball
🏐 volleyball
🏑 field hockey stick and ball
🏒 ice hockey stick and puck
🏓 table tennis paddle and ball
🏔 snow capped mountain
🏕 camping
🏖 beach with umbrella
🏗 building construction
🏘 house buildings
🏙 cityscape
🏚 derelict house building
🏛 classical building
🏜 desert
🏝 desert island
🏞 national park
🏟 stadium
🏠 house building
🏡 house with garden
🏢 office building
🏣 japanese post office
🏤 european post office
🏥 hospital
🏦 bank
🏧 automated teller machine
🏨 hotel
🏩 love hotel
🏪 convenience store
🏫 school
🏬 department store
🏭 factory
🏮 izakaya lantern
🏯 japanese castle
🏰 european castle
🏳 waving white flag
🏴 waving black flag
🏵 rosette
🏷 label
🏸 badminton racquet and shuttlecock
🏹 bow and arrow
🏺 amphora
🐀 rat
🐁 mouse
🐂 ox
🐃 water buffalo
🐄 cow
🐅 tiger
🐆 leopard
🐇 rabbit
🐈 cat
🐉 dragon
🐊 crocodile
🐋 whale
🐌 snail
🐍 snake
🐎 horse
🐏 ram
🐐 goat
🐑 sheep
🐒 monkey
🐓 rooster
🐔 chicken
🐕 dog
🐖 pig
🐗 boar
🐘 elephant
🐙 octopus
🐚 spiral shell
🐛 bug
🐜 ant
🐝 honeybee
🐞 lady beetle
🐟 fish
🐠 tropical fish
🐡 blowfish
🐢 turtle
🐣 hatching chick
🐤 baby chick
🐥 front-facing baby chick
🐦 bird
🐧 penguin
🐨 koala
🐩 poodle
🐪 dromedary camel
🐫 bactrian camel
🐬 dolphin
🐭 mouse face
🐮 cow face
🐯 tiger face
🐰 rabbit face
🐱 cat face
🐲 dragon face
🐳 spouting whale
🐴 horse face
🐵 monkey face
🐶 dog face
🐷 pig face
🐸 frog face
🐹 hamster face
🐺 wolf face
🐻 bear face
🐼 panda face
🐽 pig nose
🐾 paw prints
🐿 chipmunk
👀 eyes
👁 eye
👂 ear
👃 nose
👄 mouth
👅 tongue
👆 white up pointing backhand index
👇 white down pointing backhand index
👈 white left pointing backhand index
👉 white right pointing backhand index
👊 fisted hand sign
👋 waving hand sign
👌 ok hand sign
👍 thumbs up sign
👎 thumbs down sign
👏 clapping hands sign
👐 open hands sign
👑 crown
👒 womans hat
👓 eyeglasses
👔 necktie
👕 t-shirt
👖 jeans
👗 dress
👘 kimono
👙 bikini
👚 womans clothes
👛 purse
👜 handbag
👝 pouch
👞 mans shoe
👟 athletic shoe
👠 high-heeled shoe
👡 womans sandal
👢 womans boots
👣 footprints
👤 bust in silhouette
👥 busts in silhouette
👦 boy
👧 girl
👨 man
👩 woman
👪 family
👫 man and woman holding hands
👬 two men holding hands
👭 two women holding hands
👮 police officer
👯 woman with bunny ears
👰 bride with veil
👱 person with blond hair
👲 man with gua pi mao
👳 man with turban
👴 older man
👵 older woman
👶 baby
👷 construction worker
👸 princess
👹 japanese ogre
👺 japanese goblin
👻 ghost
👼 baby angel
👽 extraterrestrial alien
👾 alien monster
👿 imp
💀 skull
💁 information desk person
💂 guardsman
💃 dancer
💄 lipstick
💅 nail polish
💆 face massage
💇 haircut
💈 barber pole
💉 syringe
💊 pill
💋 kiss mark
💌 love letter
💍 ring
💎 gem stone
💏 kiss
💐 bouquet
💑 couple with heart
💒 wedding
💓 beating heart
💔 broken heart
💕 two hearts
💖 sparkling heart
💗 growing heart
💘 heart with arrow
💙 blue heart
💚 green heart
💛 yellow heart
💜 purple heart
💝 heart with ribbon
💞 revolving hearts
💟 heart decoration
💠 diamond shape with a dot inside
💡 electric light bulb
💢 anger symbol
💣 bomb
💤 sleeping symbol
💥 collision symbol
💦 splashing sweat symbol
💧 droplet
💨 dash symbol
💩 pile of poo
💪 flexed biceps
💫 dizzy symbol
💬 speech balloon
💭 thought balloon
💮 white flower
💯 hundred points symbol
💰 money bag
💱 currency exchange
💲 heavy dollar sign
💳 credit card
💴 banknote with yen sign
💵 banknote with dollar sign
💶 banknote with euro sign
💷 banknote with pound sign
💸 money with wings
💹 chart with upwards trend and yen sign
💺 seat
💻 personal computer
💼 briefcase
💽 minidisc
💾 floppy disk
💿 optical disc
📀 dvd
📁 file folder
📂 open file folder
📃 page with curl
📄 page facing up
📅 calendar
📆 tear-off calendar
📇 card index
📈 chart with upwards trend
📉 chart with downwards trend
📊 bar chart
📋 clipboard
📌 pushpin
📍 round pushpin
📎 paperclip
📏 straight ruler
📐 triangular ruler
📑 bookmark tabs
📒 ledger
📓 notebook
📔 notebook with decorative cover
📕 closed book
📖 open book
📗 green book
📘 blue book
📙 orange book
📚 books
📛 name badge
📜 scroll
📝 memo
📞 telephone receiver
📟 pager
📠 fax machine
📡 satellite antenna
📢 public address loudspeaker
📣 cheering megaphone
📤 outbox tray
📥 inbox tray
📦 package
📧 e-mail symbol
📨 incoming envelope
📩 envelope with downwards arrow above
📪 closed mailbox with lowered flag
📫 closed mailbox with raised flag
📬 open mailbox with raised flag
📭 open mailbox with lowered flag
📮 postbox
📯 postal horn
📰 newspaper
📱 mobile phone
📲 mobile phone with rightwards arrow at left
📳 vibration mode
📴 mobile phone off
📵 no mobile phones
📶 antenna with bars
📷 camera
📸 camera with flash
📹 video camera
📺 television
📻 radio
📼 videocassette
📽 film projector
📿 prayer beads
🔀 twisted rightwards arrows
🔁 clockwise rightwards and leftwards open circle arrows
🔂 clockwise rightwards and leftwards open circle arrows with circled one overlay
🔃 clockwise downwards and upwards open circle arrows
🔄 anticlockwise downwards and upwards open circle arrows
🔅 low brightness symbol
🔆 high brightness symbol
🔇 speaker with cancellation stroke
🔈 speaker
🔉 speaker with one sound wave
🔊 speaker with three sound waves
🔋 battery
🔌 electric plug
🔍 left-pointing magnifying glass
🔎 right-pointing magnifying glass
🔏 lock with ink pen
🔐 closed lock with key
🔑 key
🔒 lock
🔓 open lock
🔔 bell
🔕 bell with cancellation stroke
🔖 bookmark
🔗 link symbol
🔘 radio button
🔙 back with leftwards arrow above
🔚 end with leftwards arrow above
🔛 on with exclamation mark with left right arrow above
🔜 soon with rightwards arrow above
🔝 top with upwards arrow above
🔞 no one under eighteen symbol
🔟 keycap ten
🔠 input symbol for latin capital letters
🔡 input symbol for latin small letters
🔢 input symbol for numbers
🔣 input symbol for symbols
🔤 input symbol for latin letters
🔥 fire
🔦 electric torch
🔧 wrench
🔨 hammer
🔩 nut and bolt
🔪 hocho
🔫 pistol
🔬 microscope
🔭 telescope
🔮 crystal ball
🔯 six pointed star with middle dot
🔰 japanese symbol for beginner
🔱 trident emblem
🔲 black square button
🔳 white square button
🔴 large red circle
🔵 large blue circle
🔶 large orange diamond
🔷 large blue diamond
🔸 small orange diamond
🔹 small blue diamond
🔺 up-pointing red triangle
🔻 down-pointing red triangle
🔼 up-pointing small red triangle
🔽 down-pointing small red triangle
🕉 om symbol
🕊 dove of peace
🕋 kaaba
🕌 mosque
🕍 synagogue
🕎 menorah with nine branches
🕐 clock face one oclock
🕑 clock face two oclock
🕒 clock face three oclock
🕓 clock face four oclock
🕔 clock face five oclock
🕕 clock face six oclock
🕖 clock face seven oclock
🕗 clock face eight oclock
🕘 clock face nine oclock
🕙 clock face ten oclock
🕚 clock face eleven oclock
🕛 clock face twelve oclock
🕜 clock face one-thirty
🕝 clock face two-thirty
🕞 clock face three-thirty
🕟 clock face four-thirty
🕠 clock face five-thirty
🕡 clock face six-thirty
🕢 clock face seven-thirty
🕣 clock face eight-thirty
🕤 clock face nine-thirty
🕥 clock face ten-thirty
🕦 clock face eleven-thirty
🕧 clock face twelve-thirty
🕯 candle
🕰 mantelpiece clock
🕳 hole
🕴 man in business suit levitating
🕵 sleuth or spy
🕶 dark sunglasses
🕷 spider
🕸 spider web
🕹 joystick
🕺 man dancing
🖇 linked paperclips
🖊 lower left ballpoint pen
🖋 lower left fountain pen
🖌 lower left paintbrush
🖍 lower left crayon
🖐 raised hand with fingers splayed
🖕 reversed hand with middle finger extended
🖖 raised hand with part between middle and ring fingers
🖤 black heart
🖥 desktop computer
🖨 printer
🖱 three button mouse
🖲 trackball
🖼 frame with picture
🗂 card index dividers
🗃 card file box
🗄 file cabinet
🗑 wastebasket
🗒 spiral note pad
🗓 spiral calendar pad
🗜 compression
🗝 old key
🗞 rolled-up newspaper
🗡 dagger knife
🗣 speaking head in silhouette
🗨 left speech bubble
🗯 right anger bubble
🗳 ballot box with ballot
🗺 world map
🗻 mount fuji
🗼 tokyo tower
🗽 statue of liberty
🗾 silhouette of japan
🗿 moyai
😀 grinning face
😁 grinning face with smiling eyes
😂 face with tears of joy
😃 smiling face with open mouth
😄 smiling face with open mouth and smiling eyes
😅 smiling face with open mouth and cold sweat
😆 smiling face with open mouth and tightly-closed eyes
😇 smiling face with halo
😈 smiling face with horns
😉 winking face
😊 smiling face with smiling eyes
😋 face savouring delicious food
😌 relieved face
😍 smiling face with heart-shaped eyes
😎 smiling face with sunglasses
😏 smirking face
😐 neutral face
😑 expressionless face
😒 unamused face
😓 face with cold sweat
😔 pensive face
😕 confused face
😖 confounded face
😗 kissing face
😘 face throwing a kiss
😙 kissing face with smiling eyes
😚 kissing face with closed eyes
😛 face with stuck-out tongue
😜 face with stuck-out tongue and winking eye
😝 face with stuck-out tongue and tightly-closed eyes
😞 disappointed face
😟 worried face
😠 angry face
😡 pouting face
😢 crying face
😣 persevering face
😤 face with look of triumph
😥 disappointed but relieved face
😦 frowning face with open mouth
😧 anguished face
😨 fearful face
😩 weary face
😪 sleepy face
😫 tired face
😬 grimacing face
😭 loudly crying face
😮 face with open mouth
😯 hushed face
😰 face with open mouth and cold sweat
😱 face screaming in fear
😲 astonished face
😳 flushed face
😴 sleeping face
😵 dizzy face
😶 face without mouth
😷 face with medical mask
😸 grinning cat face with smiling eyes
😹 cat face with tears of joy
😺 smiling cat face with open mouth
😻 smiling cat face with heart-shaped eyes
😼 cat face with wry smile
😽 kissing cat face with closed eyes
😾 pouting cat face
😿 crying cat face
🙀 weary cat face
🙁 slightly frowning face
🙂 slightly smiling face
🙃 upside-down face
🙄 face with rolling eyes
🙅 face with no good gesture
🙆 face with ok gesture
🙇 person bowing deeply
🙈 see-no-evil monkey
🙉 hear-no-evil monkey
🙊 speak-no-evil monkey
🙋 happy person raising one hand
🙌 person raising both hands in celebration
🙍 person frowning
🙎 person with pouting face
🙏 person with folded hands
🚀 rocket
🚁 helicopter
🚂 steam locomotive
🚃 railway car
🚄 high-speed train
🚅 high-speed train with bullet nose
🚆 train
🚇 metro
🚈 light rail
🚉 station
🚊 tram
🚋 tram car
🚌 bus
🚍 oncoming bus
🚎 trolleybus
🚏 bus stop
🚐 minibus
🚑 ambulance
🚒 fire engine
🚓 police car
🚔 oncoming police car
🚕 taxi
🚖 oncoming taxi
🚗 automobile
🚘 oncoming automobile
🚙 recreational vehicle
🚚 delivery truck
🚛 articulated lorry
🚜 tractor
🚝 monorail
🚞 mountain railway
🚟 suspension railway
🚠 mountain cableway
🚡 aerial tramway
🚢 ship
🚣 rowboat
🚤 speedboat
🚥 horizontal traffic light
🚦 vertical traffic light
🚧 construction sign
🚨 police cars revolving light
🚩 triangular flag on post
🚪 door
🚫 no entry sign
🚬 smoking symbol
🚭 no smoking symbol
🚮 put litter in its place symbol
🚯 do not litter symbol
🚰 potable water symbol
🚱 non-potable water symbol
🚲 bicycle
🚳 no bicycles
🚴 bicyclist
🚵 mountain bicyclist
🚶 pedestrian
🚷 no pedestrians
🚸 children crossing
🚹 mens symbol
🚺 womens symbol
🚻 restroom
🚼 baby symbol
🚽 toilet
🚾 water closet
🚿 shower
🛀 bath
🛁 bathtub
🛂 passport control
🛃 customs
🛄 baggage claim
🛅 left luggage
🛋 couch and lamp
🛌 sleeping accommodation
🛍 shopping bags
🛎 bellhop bell
🛏 bed
🛐 place of worship
🛑 octagonal sign
🛒 shopping trolley
🛕 hindu temple
🛖 hut
🛗 elevator
🛜 wireless
🛝 playground slide
🛞 wheel
🛟 ring buoy
🛠 hammer and wrench
🛡 shield
🛢 oil drum
🛣 motorway
🛤 railway track
🛥 motor boat
🛩 small airplane
🛫 airplane departure
🛬 airplane arriving
🛰 satellite
🛳 passenger ship
🛴 scooter
🛵 motor scooter
🛶 canoe
🛷 sled
🛸 flying saucer
🛹 skateboard
🛺 auto rickshaw
🛻 pickup truck
🛼 roller skate
🟠 large orange circle
🟡 large yellow circle
🟢 large green circle
🟣 large purple circle
🟤 large brown circle
🟥 large red square
🟦 large blue square
🟧 large orange square
🟨 large yellow square
🟩 large green square
🟪 large purple square
🟫 large brown square
🟰 heavy equals sign
🤌 pinched fingers
🤍 white heart
🤎 brown heart
🤏 pinching hand
🤐 zipper-mouth face
🤑 money-mouth face
🤒 face with thermometer
🤓 nerd face
🤔 thinking face
🤕 face with head-bandage
🤖 robot face
🤗 hugging face
🤘 sign of the horns
🤙 call me hand
🤚 raised back of hand
🤛 left-facing fist
🤜 right-facing fist
🤝 handshake
🤞 hand with index and middle fingers crossed
🤟 i love you hand sign
🤠 face with cowboy hat
🤡 clown face
🤢 nauseated face
🤣 rolling on the floor laughing
🤤 drooling face
🤥 lying face
🤦 face palm
🤧 sneezing face
🤨 face with one eyebrow raised
🤩 grinning face with star eyes
🤪 grinning face with one large and one small eye
🤫 face with finger covering closed lips
🤬 serious face with symbols covering mouth
🤭 smiling face with smiling eyes and hand covering mouth
🤮 face with open mouth vomiting
🤯 shocked face with exploding head
🤰 pregnant woman
🤱 breast-feeding
🤲 palms up together
🤳 selfie
🤴 prince
🤵 man in tuxedo
🤶 mother christmas
🤷 shrug
🤸 person doing cartwheel
🤹 juggling
🤺 fencer
🤼 wrestlers
🤽 water polo
🤾 handball
🤿 diving mask
🥀 wilted flower
🥁 drum with drumsticks
🥂 clinking glasses
🥃 tumbler glass
🥄 spoon
🥅 goal net
🥇 first place medal
🥈 second place medal
🥉 third place medal
🥊 boxing glove
🥋 martial arts uniform
🥌 curling stone
🥍 lacrosse stick and ball
🥎 softball
🥏 flying disc
🥐 croissant
🥑 avocado
🥒 cucumber
🥓 bacon
🥔 potato
🥕 carrot
🥖 baguette bread
🥗 green salad
🥘 shallow pan of food
🥙 stuffed flatbread
🥚 egg
🥛 glass of milk
🥜 peanuts
🥝 kiwifruit
🥞 pancakes
🥟 dumpling
🥠 fortune cookie
🥡 takeout box
🥢 chopsticks
🥣 bowl with spoon
🥤 cup with straw
🥥 coconut
🥦 broccoli
🥧 pie
🥨 pretzel
🥩 cut of meat
🥪 sandwich
🥫 canned food
🥬 leafy green
🥭 mango
🥮 moon cake
🥯 bagel
🥰 smiling face with smiling eyes and three hearts
🥱 yawning face
🥲 smiling face with tear
🥳 face with party horn and party hat
🥴 face with uneven eyes and wavy mouth
🥵 overheated face
🥶 freezing face
🥷 ninja
🥸 disguised face
🥹 face holding back tears
🥺 face with pleading eyes
🥻 sari
🥼 lab coat
🥽 goggles
🥾 hiking boot
🥿 flat shoe
🦀 crab
🦁 lion face
🦂 scorpion
🦃 turkey
🦄 unicorn face
🦅 eagle
🦆 duck
🦇 bat
🦈 shark
🦉 owl
🦊 fox face
🦋 butterfly
🦌 deer
🦍 gorilla
🦎 lizard
🦏 rhinoceros
🦐 shrimp
🦑 squid
🦒 giraffe face
🦓 zebra face
🦔 hedgehog
🦕 sauropod
🦖 t-rex
🦗 cricket
🦘 kangaroo
🦙 llama
🦚 peacock
🦛 hippopotamus
🦜 parrot
🦝 raccoon
🦞 lobster
🦟 mosquito
🦠 microbe
🦡 badger
🦢 swan
🦣 mammoth
🦤 dodo
🦥 sloth
🦦 otter
🦧 orangutan
🦨 skunk
🦩 flamingo
🦪 oyster
🦫 beaver
🦬 bison
🦭 seal
🦮 guide dog
🦯 probing cane
🦰 emoji component red hair
🦱 emoji component curly hair
🦲 emoji component bald
🦳 emoji component white hair
🦴 bone
🦵 leg
🦶 foot
🦷 tooth
🦸 superhero
🦹 supervillain
🦺 safety vest
🦻 ear with hearing aid
🦼 motorized wheelchair
🦽 manual wheelchair
🦾 mechanical arm
🦿 mechanical leg
🧀 cheese wedge
🧁 cupcake
🧂 salt shaker
🧃 beverage box
🧄 garlic
🧅 onion
🧆 falafel
🧇 waffle
🧈 butter
🧉 mate drink
🧊 ice cube
🧋 bubble tea
🧌 troll
🧍 standing person
🧎 kneeling person
🧏 deaf person
🧐 face with monocle
🧑 adult
🧒 child
🧓 older adult
🧔 bearded person
🧕 person with headscarf
🧖 person in steamy room
🧗 person climbing
🧘 person in lotus position
🧙 mage
🧚 fairy
🧛 vampire
🧜 merperson
🧝 elf
🧞 genie
🧟 zombie
🧠 brain
🧡 orange heart
🧢 billed cap
🧣 scarf
🧤 gloves
🧥 coat
🧦 socks
🧧 red gift envelope
🧨 firecracker
🧩 jigsaw puzzle piece
🧪 test tube
🧫 petri dish
🧬 dna double helix
🧭 compass
🧮 abacus
🧯 fire extinguisher
🧰 toolbox
🧱 brick
🧲 magnet
🧳 luggage
🧴 lotion bottle
🧵 spool of thread
🧶 ball of yarn
🧷 safety pin
🧸 teddy bear
🧹 broom
🧺 basket
🧻 roll of paper
🧼 bar of soap
🧽 sponge
🧾 receipt
🧿 nazar amulet
🩰 ballet shoes
🩱 one-piece swimsuit
🩲 briefs
🩳 shorts
🩴 thong sandal
🩵 light blue heart
🩶 grey heart
🩷 pink heart
🩸 drop of blood
🩹 adhesive bandage
🩺 stethoscope
🩻 x-ray
🩼 crutch
🪀 yo-yo
🪁 kite
🪂 parachute
🪃 boomerang
🪄 magic wand
🪅 pinata
🪆 nesting dolls
🪇 maracas
🪈 flute
🪐 ringed planet
🪑 chair
🪒 razor
🪓 axe
🪔 diya lamp
🪕 banjo
🪖 military helmet
🪗 accordion
🪘 long drum
🪙 coin
🪚 carpentry saw
🪛 screwdriver
🪜 ladder
🪝 hook
🪞 mirror
🪟 window
🪠 plunger
🪡 sewing needle
🪢 knot
🪣 bucket
🪤 mouse trap
🪥 toothbrush
🪦 headstone
🪧 placard
🪨 rock
🪩 mirror ball
🪪 identification card
🪫 low battery
🪬 hamsa
🪭 folding hand fan
🪮 hair pick
🪯 khanda
🪰 fly
🪱 worm
🪲 beetle
🪳 cockroach
🪴 potted plant
🪵 wood
🪶 feather
🪷 lotus
🪸 coral
🪹 empty nest
🪺 nest with eggs
🪻 hyacinth
🪼 jellyfish
🪽 wing
🪿 goose
🫀 anatomical heart
🫁 lungs
🫂 people hugging
🫃 pregnant man
🫄 pregnant person
🫅 person with crown
🫎 moose
🫏 donkey
🫐 blueberries
🫑 bell pepper
🫒 olive
🫓 flatbread
🫔 tamale
🫕 fondue
🫖 teapot
🫗 pouring liquid
🫘 beans
🫙 jar
🫚 ginger root
🫛 pea pod
🫠 melting face
🫡 saluting face
🫢 face with open eyes and hand over mouth
🫣 face with peeking eye
🫤 face with diagonal mouth
🫥 dotted line face
🫦 biting lip
🫧 bubbles
🫨 shaking face
🫰 hand with index finger and thumb crossed
🫱 rightwards hand
🫲 leftwards hand
🫳 palm down hand
🫴 palm up hand
🫵 index pointing at the viewer
🫶 heart hands
🫷 leftwards pushing hand
🫸 rightwards pushing hand`;
export const norm = t => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const de = DE.split('\n').map(l => { const [w, e] = l.split('|'); return { w: w.split(' '), e: e.split(' ') }; });
const en = new Map(EN.split('\n').map(l => { const c = String.fromCodePoint(l.codePointAt(0)); return [c, l.slice(c.length + 1).split(/[ -]/)]; }));
let lands = null;
function landOf(e) {
  const cp = [...e].map(x => x.codePointAt(0) - 0x1F1A5);
  if (cp.length !== 2 || cp.some(x => x < 65 || x > 90)) return null;
  try { lands ||= new Intl.DisplayNames('de', { type: 'region' }); return norm(lands.of(String.fromCharCode(...cp))); } catch { return null; }
}
export function searchEmojis(cats, text, max = 120) {
  const qs = norm(text).split(/\s+/).filter(Boolean); if (!qs.length) return [];
  const all = cats.flatMap(c => c.list), known = new Set(all), hits = new Map();
  const add = (e, s) => { if (known.has(e) && s > (hits.get(e) || 0)) hits.set(e, s); };
  for (const q of qs) {
    de.forEach(({ w, e }) => {
      const s = w.includes(q) ? 500 : w.some(x => x.startsWith(q)) ? 400 : q.length > 2 && w.some(x => x.includes(q) || (x.length > 3 && q.startsWith(x))) ? 300 : 0;
      if (s) e.forEach((x, i) => add(x, s - i));
    });
    if (q.length > 1) for (const e of all) {
      const l = landOf(e);
      if (l) { if (l.split(/[ -]/).some(x => x.startsWith(q))) add(e, 250); continue; }
      const n = [...e].flatMap(c => en.get(c) || []);
      if (n.includes(q)) add(e, 200); else if (n.some(x => x.startsWith(q))) add(e, 100);
    }
  }
  return [...hits].sort((a, b) => b[1] - a[1]).slice(0, max).map(x => x[0]);
}
