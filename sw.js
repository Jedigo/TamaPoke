// Offline support: app shell precached, sprites cached the first time they load.
const VERSION = 'tp-a953b70';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png',
  'js/main.js', 'js/signs.js', 'js/bigui.js', 'js/trail.js', 'js/legendtrail.js', 'js/nature.js', 'js/friends.js', 'js/icons.js', 'js/stamp.js', 'js/paint.js', 'js/paintlist.js', 'art/32.webp', 'art/64.webp', 'art/128.webp', 'art/256.webp', 'art/island.webp', 'art/tub-back.webp', 'art/tub-front.webp', 'art/bowl-back.webp', 'art/bowl-front.webp', 'art/frosting-chocolate.webp', 'art/frosting-strawberry.webp', 'art/frosting-vanilla.webp', 'art/case-empty.webp', 'art/case-glass.webp', 'art/board.webp', 'js/itemicon.js', 'icons/32.png', 'icons/64.png', 'icons/144.png', 'icons/256.png', 'js/version.js', 'js/pet.js', 'js/game.js', 'js/gfx.js', 'js/scenes.js', 'js/rules.js', 'js/morning.js', 'js/growth.js', 'js/migrate.js', 'js/pasture.js', 'js/yardlife.js', 'js/battle.js', 'js/teams.js', 'js/combat.js', 'js/combatui.js', 'js/movebook.js', 'js/movepools.js', 'js/movetext.js', 'js/battery.js', 'js/journey.js', 'js/trainerpic.js', 'js/types.js', 'js/moves.js', 'js/typeui.js', 'js/items.js', 'js/areas.js', 'js/regions.js', 'js/world.js', 'js/regionart.js', 'js/worldui.js', 'js/skillui.js', 'js/cakepop.js', 'js/cakepopui.js', 'js/explore.js', 'js/trek.js', 'js/wild.js', 'js/areaart.js', 'js/battlefx.js', 'js/play.js', 'js/visit.js', 'js/bath.js', 'js/cafe.js', 'js/brew.js', 'js/cafeui.js', 'js/bathui.js', 'js/radial.js', 'js/minigames.js', 'js/trainui.js', 'js/data.js', 'js/sprites.js', 'js/faces.js', 'js/facedata.js', 'js/express.js', 'js/motion.js', 'js/joinfx.js', 'js/evolveui.js', 'js/follow.js', 'js/economy.js', 'js/gear.js', 'js/gearlife.js', 'js/gearart.js', 'js/fightmove.js', 'js/anims.js', 'js/hands.js', 'js/native.js', 'anims.json', 'js/audio.js', 'gear/2/ball.png', 'gear/2/ball_roll.png', 'gear/2/doll.png', 'gear/2/music.png', 'gear/2/bag.png', 'gear/2/bag_swing.png', 'gear/2/dummy.png', 'gear/2/course.png', 'gear/2/mat.png', 'gear/2/cushion.png', 'gear/2/basin.png', 'gear/2/feeder.png', 'gear/3/ball.png', 'gear/3/ball_roll.png', 'gear/3/doll.png', 'gear/3/music.png', 'gear/3/bag.png', 'gear/3/bag_swing.png', 'gear/3/dummy.png', 'gear/3/course.png', 'gear/3/mat.png', 'gear/3/cushion.png', 'gear/3/basin.png', 'gear/3/feeder.png', 'gear/5/ball.png', 'gear/5/ball_roll.png', 'gear/5/doll.png', 'gear/5/music.png', 'gear/5/bag.png', 'gear/5/bag_swing.png', 'gear/5/dummy.png', 'gear/5/course.png', 'gear/5/mat.png', 'gear/5/cushion.png', 'gear/5/basin.png', 'gear/5/feeder.png', 'gear/8/ball.png', 'gear/8/ball_roll.png', 'gear/8/doll.png', 'gear/8/music.png', 'gear/8/bag.png', 'gear/8/bag_swing.png', 'gear/8/dummy.png', 'gear/8/course.png', 'gear/8/mat.png', 'gear/8/cushion.png', 'gear/8/basin.png', 'gear/8/feeder.png', 'mons/thumbs.bin', 'portrait-credits.txt', 'sprite-credits.txt', 'test.html', 'battle.html', 'js/testbattle.js', 'test.css', 'js/testboot.js', 'js/testlab.js', 'js/testtools.js', 'studio.html', 'studio.css', 'js/studio.js', 'js/studiodata.js', 'js/studioscene.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const sprite = e.request.url.includes('/mons/');
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(e.request);
    if (hit && sprite) return hit;  // sprites never change: cache-first
    try {  // shell: network-first so updates land, cache as fallback
      const res = await fetch(e.request, { cache: 'no-cache' });  // revalidate, don't trust the HTTP cache
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  }));
});
