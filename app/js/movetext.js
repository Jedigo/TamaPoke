// What every attack looks like, in one short sentence of its own (the user, 2026-12-28). What it does in a
// fight is not written here: combatui.js says that from the numbers in movebook.js, so the two always agree.
const L = `
tackle|Runs at the foe and bumps into it.
scratch|Scratches with sharp little claws.
pound|Whacks the foe with a paw or tail.
quick-attack|Zooms in before the foe can blink.
headbutt|Lowers its head and charges.
flail|Wiggles and thrashes all over the place.
fury-attack|Jabs again and again with a horn or beak.
horn-attack|Pokes hard with a pointy horn.
vice-grip|Squeezes the foe between big pincers.
fury-swipes|Scratches left, right, left, right!
swift|Shoots stars that chase the foe.
echoed-voice|Shouts, and the echo shouts too.
hyper-fang|Chomps down with huge front teeth.
slash|One long swipe with razor-sharp claws.
body-slam|Jumps up and lands on top of the foe.
take-down|Crashes into the foe at full speed.
dizzy-punch|A swinging punch that makes heads spin.
tri-attack|Fires a beam of fire, ice and lightning.
hyper-voice|Screams so loud that the air shakes.
ember|Spits a few small, hot flames.
fire-fang|Bites with teeth that are on fire.
flame-charge|Wraps itself in flames and runs.
fire-punch|Punches with a burning fist.
flame-burst|Throws a fireball that goes pop!
flamethrower|Breathes out a long stream of fire.
fire-blast|A giant star of fire burns everything.
flame-wheel|Rolls into the foe as a wheel of fire.
flare-blitz|Turns into a blazing comet and crashes in.
water-gun|Squirts water right in the face.
bubble|Blows lots of bubbles that go pop.
aqua-jet|Shoots forward inside a jet of water.
water-pulse|Sends out a big, wobbly ring of water.
surf|A giant wave rolls over the foe.
hydro-pump|Blasts water like a fire hose.
aqua-tail|Swings its tail like a crashing wave.
waterfall|Rushes up a waterfall and slams down.
crabhammer|Hammers down with one huge claw.
razor-shell|Cuts with the sharp edge of a shell.
thunder-shock|Gives the foe a small electric zap.
spark|Bumps into the foe while it crackles.
thunder-punch|Punches with a fist full of lightning.
thunderbolt|Fires a bright bolt of lightning.
thunder|Calls down lightning from the clouds.
discharge|Lets electricity fly in all directions.
electroweb|Throws a net made of electricity.
vine-whip|Slaps the foe with two long vines.
absorb|Sips a little energy from the foe.
mega-drain|Gulps down energy from the foe.
bullet-seed|Spits seeds, one after the other.
magical-leaf|Magic leaves that find their way.
razor-leaf|Throws leaves as sharp as knives.
petal-dance|Dances in a storm of flower petals.
giga-drain|Drinks up a huge amount of energy.
solar-beam|Collects sunlight and fires it all at once.
seed-bomb|Drops big, hard seeds from above.
leaf-blade|Slices with a leaf like a sword.
power-whip|Swings a thick vine with all its might.
powder-snow|Blows cold, sparkling snow.
icy-wind|Breathes out a freezing breeze.
ice-shard|Flings a sharp piece of ice.
ice-beam|Fires a beam that freezes what it hits.
blizzard|A howling snowstorm covers the foe.
karate-chop|Chops with the side of its hand.
low-kick|Kicks low and trips the foe.
double-kick|Kicks once, then kicks again.
rock-smash|Hits hard enough to crack a rock.
mach-punch|A punch too fast to see.
cross-chop|Chops with both arms crossed.
dynamic-punch|Puts all its power into one punch.
high-jump-kick|Leaps up high and kicks with its knee.
poison-sting|Pricks the foe with a poison stinger.
poison-jab|Jabs with an arm full of poison.
poison-fang|Bites with teeth that drip poison.
acid|Splashes the foe with stinging acid.
smog|Puffs out a dirty, stinky cloud.
venoshock|Pours a special poison over the foe.
sludge|Throws a lump of stinky sludge.
sludge-bomb|A big ball of sludge goes splat!
gunk-shot|Hurls a whole heap of trash.
cross-poison|Slashes an X with poisoned claws.
mud-slap|Flicks mud into the foe's eyes.
mud-shot|Shoots balls of wet mud.
bulldoze|Stomps along until the ground wobbles.
bone-club|Bonks the foe with a bone.
dig|Digs a tunnel and pops up under the foe.
earthquake|Shakes the whole ground.
bonemerang|Throws a bone that flies back again.
drill-run|Spins like a drill and runs at the foe.
gust|Flaps up a strong gust of wind.
peck|Pecks with a pointy beak.
wing-attack|Hits with its wings spread wide.
aerial-ace|Swoops in a curve nobody can follow.
fly|Flies up high and dives down.
drill-peck|Spins its beak like a drill.
brave-bird|Tucks in its wings and dives without fear.
bounce|Bounces up high and lands on the foe.
confusion|Pushes the foe with the power of thought.
psybeam|Shoots a strange, colorful ray.
psychic|Lifts the foe with its mind and throws it.
psystrike|Turns a thought into a crashing wave.
zen-headbutt|Thinks very hard, then uses its head.
bug-bite|Nibbles with strong little jaws.
fury-cutter|Cuts with its claws, faster and faster.
struggle-bug|Fights back with buzzing energy.
twineedle|Stabs with two needles at once.
x-scissor|Snips an X with its claws.
bug-buzz|Buzzes its wings until ears ring.
megahorn|Rams the foe with a mighty horn.
rock-throw|Picks up a rock and throws it.
smack-down|Throws a stone that hits like a hammer.
rollout|Curls up and rolls over the foe.
ancient-power|Lifts very old stones and lets them fly.
rock-slide|Makes a pile of rocks tumble down.
stone-edge|Sharp stones shoot out of the ground.
lick|A long, wet lick. Yuck!
hex|Puts a spooky curse on the foe.
shadow-ball|Throws a ball made of shadows.
twister|Spins up a wild tornado.
dragon-tail|Swats the foe with a heavy dragon tail.
dragon-pulse|Roars out a wave of dragon energy.
outrage|Gets furious and smashes everything.
bite|Bites with pointy teeth.
pursuit|Chases the foe and gives it no time.
feint-attack|Looks harmless, then hits from the side.
crunch|Crunches down with its strongest teeth.
metal-claw|Scratches with claws of steel.
mirror-shot|Flashes light from its shiny body.
iron-tail|Swings a tail as hard as iron.
flash-cannon|Gathers all its light and fires it.
disarming-voice|A sweet cry that reaches every heart.
fairy-wind|Stirs up a sparkling fairy breeze.
draining-kiss|A kiss that steals some energy.
moonblast|Borrows the moon's light and throws it.
dazzling-gleam|One bright flash of fairy light!
poison-powder|Sprinkles purple poison dust.
toxic|Splashes the foe with very bad poison.
poison-gas|Lets out a cloud of poison gas.
will-o-wisp|Sends spooky little blue flames.
thunder-wave|A soft electric wave makes muscles stiff.
stun-spore|Sprinkles yellow powder that tingles.
glare|Stares until the foe is scared stiff.
string-shot|Wraps the foe in sticky thread.
sleep-powder|Sprinkles dust that makes eyes heavy.
hypnosis|Looks deep into the foe's eyes.
sing|Sings a soft lullaby.
lovely-kiss|A strange kiss that makes the foe doze off.
spore|A puff of mushroom dust. Good night!
yawn|Yawns, and the foe has to yawn too.
harden|Makes its whole body stiff and hard.
withdraw|Hides inside its shell.
defense-curl|Curls up into a tight ball.
barrier|Builds a strong wall out of thoughts.
iron-defense|Makes its skin as hard as iron.
acid-armor|Turns soft and slippery like jelly.
protect|Holds up a glowing shield.
growl|Growls so cutely that the foe goes easy.
charm|Looks so sweet that nobody hits hard.
sand-attack|Kicks sand so the foe can't see well.
smokescreen|Hides behind thick black smoke.
swords-dance|Dances wildly to get ready to fight.
growth|Grows a bit bigger in no time.
focus-energy|Takes a deep breath and aims well.
dragon-dance|Dances an old, mighty dragon dance.
nasty-plot|Thinks up a really sneaky plan.
calm-mind|Closes its eyes and becomes very calm.
bulk-up|Flexes its muscles until they grow.
work-up|Hops up and down to get excited.
howl|Howls loudly to feel brave.
meditate|Sits still and wakes its inner power.
sharpen|Makes its edges nice and pointy.
hone-claws|Sharpens its claws on a stone.
leer|Gives a mean look. The foe gets nervous.
tail-whip|Wags its tail. The foe forgets to guard.
screech|Screeches so the foe covers its ears.
recover|Heals its own scratches and bruises.
roost|Lands and rests its wings.
soft-boiled|Eats a very healthy egg.
synthesis|Soaks up sunshine with its leaves.
moonlight|Bathes in the gentle light of the moon.
morning-sun|Warms up in the first light of the day.
milk-drink|Drinks a big glass of fresh milk.
slack-off|Lies down and does nothing at all.
baton-pass|Hands its power on, like in a relay race.
wish|Makes a wish on a star.
aromatherapy|Spreads a smell that makes you feel well.
heal-bell|Rings a bell with a healing sound.
heal-pulse|Sends out a warm, healing wave.
light-screen|Puts up a wall of shining light.
reflect|Puts up a wall that works like a mirror.
safeguard|Wraps its team in a gentle glow.
helping-hand|Cheers and lends a helping hand.
stealth-rock|Hides pointy rocks around the foe.
spikes|Scatters small spikes on the ground.
toxic-spikes|Scatters spikes dipped in poison.
roar|Roars so loud that knees shake.
whirlwind|Whips up a wind that blows foes about.
haze|Fills the air with a cold, dark mist.
spite|Plays a mean ghost trick.
torment|Teases the foe until it is upset.
disable|Points at the foe and blocks its power.
endure|Grits its teeth and will not give up.
substitute|Makes a doll that looks like itself.
rest|Lies down for a good, deep nap.
belly-drum|Drums on its belly. Boom, boom, boom!
hyper-beam|Fires the biggest beam of all.
giga-impact|Slams in with every bit of its strength.
double-edge|Throws itself at the foe without a care.
explosion|KABOOM! Everything goes up in smoke.
reversal|Fights back when things look bad.
`;
export const LOOKS = Object.fromEntries(L.trim().split('\n').map((s) => s.split('|')));
