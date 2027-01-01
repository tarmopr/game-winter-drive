import * as THREE from 'three';
import { groundHeight, isOnThreshingFloor, roads } from './layout.js';
import { shared, prepareShadows, LightRegistry, HeadlightShadow } from './lighting.js';
import { BakedShadows } from './bakedShadows.js';
import { Breakables } from './breakables.js';
import { makeNoiseTexture, makeBlueNoiseTexture } from './textures.js';
import { terrainMaterials, buildTerrain, updateTerrainDetail, TrackPainter } from './terrain.js';
import { Vegetation, plantBogForest, plantVegetation } from './trees.js';
import { Kit, makeMaterials, sampleOf } from './kit.js';
import { buildHouses } from './buildings.js';
import { buildThreshingBarn } from './threshingBarn.js';
import { smokeSources } from './houseParts.js';
import { scatterSnowDebris, updateClods } from './snowDebris.js';
import { buildProps, addSignFactory, reserveDeliveryTrees } from './props.js';
import { buildSky, buildEnvironment } from './sky.js';
import { Snowfall, ChimneySmoke, Puffs, Sparks } from './particles.js';
import { PostPipeline } from './post.js';
import { CarModel } from './carModel.js';
import { DriversSeat } from './driversSeat.js';
import { CarPhysics, blendStates } from './carPhysics.js';
import { SoundScape } from './audio.js';
import { Game, ChaseCamera } from './game.js';
import { Wildlife } from './wildlife.js';
import { Passenger } from './passenger.js';
import { Surprises } from './surprises.js';
import { CANNOT_WAIT, openTailor, nearby, sewOn, sewSeenWithin, soon } from './tailor.js';
import { offerInstall, OfflineCopy } from './install.js';
import { isTouchScreen, uprightScreen, fillScreen, keepScreenAwake, buzz } from './phone.js';
import { Horn } from './horn.js';
import { Sauna } from './sauna.js';
import { waterMaterial } from './iceHole.js';
import { NightSky } from './nightSky.js';
import { Weather } from './weather.js';
import { Tour } from './tour.js';
import { News } from './news.js';
import { AstasLorry } from './astasLorry.js';
import { Flatbed } from './flatbed.js';
import { KustasShop } from './kustasShop.js';
import { Rehepapp } from './rehepapp.js';
import { OnItsSide } from './onItsSide.js';
import { OwnWays } from './ownWays.js';
import { Races } from './races.js';
import { Radio } from './radio.js';
import { Settings } from './settings.js';
import { Sightlines } from './sightlines.js';
import { Stereo } from './stereo.js';
import { Changelog } from './changelog.js';
import { EveningSheet } from './eveningSheet.js';
import { Mode, ROAMERS } from './modes.js';
import { RaceEvening } from './raceEvening.js';
import { MenuKeys } from './menuKeys.js';
import { Wipers } from './wipers.js';
import { Deeds } from './deeds.js';
import { Stroll } from './stroll.js';
import { VillageMap } from './villageMap.js';
import { Wayfinder } from './wayfinder.js';
import { visitedHouses } from './villagePlaces.js';
import { Chauffeur } from './chauffeur.js';
import { PhotoMode } from './photo.js';
import { TouchControls } from './controls.js';
import { Glance } from './glance.js';
import { Doughnuts } from './doughnuts.js';
import { Queasy } from './queasy.js';
import { IceRoad } from './iceRoad.js';
import { Errands } from './errands.js';
import { Snowman } from './snowman.js';
import { LooseThings, layOutLooseThings } from './looseThings.js';
import { Kratt } from './kratt.js';
import { Pisuhand } from './pisuhand.js';
import { Midnight } from './midnight.js';
import { Moose } from './moose.js';
import { Lynx } from './lynx.js';
import { DrinksMenu } from './drinksMenu.js';
import { Choice } from './choice.js';
import { Indoors } from './indoors.js';
import { Pub } from './pub.js';
import { Hall } from './hall.js';
import { LostShoe } from './lostShoe.js';
import { Smithy } from './smithy.js';
import { SaunaVisit } from './saunaVisit.js';
import { SausageNight } from './sausageNight.js';
import { Pastor } from './pastor.js';
import { Santa } from './santa.js';
import { TahmaToomas } from './tahmaToomas.js';
import { CarPark, CAR_PARK_AT } from './carPark.js';
import { Eksitaja } from './eksitaja.js';
import { Calendar } from './calendar.js';
import { Evenings } from './evenings.js';
import { Cassettes } from './cassettes.js';
import { lightStage } from './choir.js';
import { ShopVan } from './shopVan.js';
import { BusStop } from './busStop.js';
import { Bus } from './bus.js';
import { BorrowedBus } from './borrowedBus.js';
import { reserveBusPlace } from './lostBus.js';
import { Slippers } from './slippers.js';
import { Purse } from './purse.js';
import { Tips } from './tips.js';
import { Tipsy } from './tipsy.js';
import { Wells } from './wells.js';
import { NightShop } from './nightShop.js';
import { Hints } from './hints.js';
import { QuietStops } from './quietStops.js';
import { Keepsakes } from './keepsakes.js';
import { Gifts } from './gifts.js';
import { SnowSupper } from './snowSupper.js';
import { SnowLanterns, keepSpareLamps } from './snowLanterns.js';
import { SparklerRide } from './sparklerRide.js';
import { GateLights, reserveGates } from './gateLights.js';
import { BearDen } from './bearDen.js';
import { BoilingWell } from './boilingWell.js';
import { GiantsStone } from './giantsStone.js';
import { GiantStory } from './giantStory.js';
import { WitchesWell } from './witchesWell.js';
import { Bog } from './bog.js';
import { BogBall } from './bogBall.js';
import { BogStory } from './bogStory.js';
import { Grove } from './grove.js';
import { GroveStory } from './groveStory.js';
import { GreyOne } from './greyOne.js';
import { Sleeper } from './sleeper.js';
import { WalkingTrees } from './walkingTrees.js';
import { ResolutionGuide } from './resolution.js';
import { chosenBattery, Pacer } from './pacing.js';
import { FrameMeter } from './frameMeter.js';
import { settlePlaces } from './places.js';
import { Album } from './album.js';
import { Slip } from './slip.js';
import { TodoList } from './todo.js';
import { Trailer } from './trailer.js';
import { Outfit } from './outfit.js';
import { DressingUp } from './dressing.js';
import { Garage, chosenCar } from './garage.js';
import { ThingsCard } from './thingsCard.js';
import { BootVisit } from './bootVisit.js';
import { ShopVisit } from './shopVisit.js';
import { GarageVisit } from './garageVisit.js';
import { KartTalk } from './kartTalk.js';
import { TractorChore } from './tractorChore.js';
import { VillageTraffic } from './villageTraffic.js';
import { Postman } from './postman.js';
import { KaljusRide } from './kaljusRide.js';
import { AtTheReins } from './atTheReins.js';
import { IceFishing } from './iceFishing.js';
import { OneSki } from './oneSki.js';
import { BackIn1987 } from './backIn1987.js';
import { ChurchClock } from './churchClock.js';
import { VillageTime } from './villageTime.js';
import { YardAnswers } from './yardAnswers.js';
import { YesterdaysCar } from './yesterdaysCar.js';
import { Limelight } from './limelight.js';
import { recall, remember } from './storage.js';
import { makeRandom } from './util.js';

const STEP = 1 / 120;
const PAD_ANSWERS = [14, 12, 15, 13];
const TITLE_TEXT_WIDTH = 500;
const CAR_VIEW_WIDTH = 4.6;
const SAVES_EVERY = 10;
const PUFF_EVERY = 0.10;
const WORTH_SAVING_AFTER = 30;
// Nobody sees that a mirror is a frame or two late, and the frames between are spared a second picture.
const QUALITY = {
  high: { pixelRatio: 2, samples: 4, moon: 8192, lamp: 1024, head: 2048, flakes: 26000, pixels: 4.2e6, mirrorEvery: 2, trees: 1, airSteps: 14 },
  medium: { pixelRatio: 1.75, samples: 4, moon: 4096, lamp: 640, head: 1280, flakes: 17000, pixels: 2.4e6, mirrorEvery: 2, trees: 1, airSteps: 14 },
  low: { pixelRatio: 1.5, samples: 2, moon: 4096, lamp: 512, head: 1024, flakes: 9000, pixels: 1.3e6, mirrorEvery: 3, trees: 0.6, airSteps: 8 },
};

const WALKS_ON = { keys: ['up', 'hand', 'enter'], buttons: [0, 7] };
const TURNS_BACK = { keys: ['down'], buttons: [1, 6] };
const PARKED = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
const NEW_ROUND = { label: 'Start driving', round: null };

const $ = (id) => document.getElementById(id);
const progress = async (fraction, text) => {
  $('bar').style.width = `${Math.round(fraction * 100)}%`;
  $('load-text').textContent = text;
  await new Promise((resolve) => setTimeout(resolve));
};

function signFontReady() {
  const stylesheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Overpass:wght@500;700;800&display=swap' });
  const loaded = new Promise((resolve) => {
    stylesheet.onload = stylesheet.onerror = resolve;
    document.head.append(stylesheet);
  }).then(() => Promise.all(['700', '800'].map((weight) => document.fonts.load(`${weight} 48px Overpass`, 'HÄRMAKÜLA')))).catch(() => {});
  const patience = new Promise((resolve) => setTimeout(resolve, 2500));
  return Promise.race([loaded, patience]);
}

// Draws even what is out of view.
function drawAll(root, draw) {
  const culled = [];
  root.traverse((part) => {
    if (part.frustumCulled) culled.push(part);
    part.frustumCulled = false;
  });
  draw();
  for (const part of culled) part.frustumCulled = true;
}

class Application {
  constructor() {
    this.canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.offlineCopy = new OfflineCopy();
    this.offlineCopy.keep();
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;
    const chosenQuality = recall('quality');
    this.qualityName = QUALITY[chosenQuality] ? chosenQuality : isTouchScreen ? 'low' : 'high';
    this.quality = QUALITY[this.qualityName];
    this.scale = 1;
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.12, 1100);
    this.camera.layers.enable(1);
    this.viewport = new THREE.Vector2(1, 1);
    this.keys = new Set();
    this.headlights = true;
    this.highBeam = false;
    this.accumulator = 0;
    this.halted = false;
    this.haltedToTurn = false;
    this.playsUpright = false;
    this.time = 0;
    this.random = makeRandom(3);
    this.resolutionGuide = new ResolutionGuide();
    this.pacer = new Pacer(chosenBattery());
    this.frameMeter = new FrameMeter($('frame-meter'));
    this.setAside = new Map();
    this.settings = new Settings();
  }

  async load() {
    const { renderer, scene, quality } = this;
    await progress(0.03, 'Letting it snow');
    const fontsReady = signFontReady();
    prepareShadows(renderer);
    shared.uNoise.value = makeNoiseTexture();
    shared.uBlueNoise.value = makeBlueNoiseTexture();
    const { texture: environment, relight } = buildEnvironment(renderer, scene);
    Object.assign(this, { environment, relightReflections: relight });
    waterMaterial.envMap = environment;
    const ground = terrainMaterials(environment);
    const materials = this.materials = makeMaterials(environment);
    this.vegetation = new Vegetation();
    this.car = new CarModel(scene, environment, fontsReady, chosenCar());
    this.post = new PostPipeline(renderer, quality);
    this.limelight = new Limelight();
    buildSky(scene);
    const shadersReady = this.tryShadersOn([...this.vegetation.samples(), sampleOf(materials)]);
    await buildTerrain(scene, ground, (f) => progress(0.05 + f * 0.35, 'Ploughing the road'));
    await progress(0.42, 'Growing spruces');
    await shadersReady;
    const kit = new Kit('village');
    const lights = new LightRegistry();
    const addSign = addSignFactory(scene);
    this.resolution = { value: new THREE.Vector2(1, 1) };
    reserveDeliveryTrees();
    await fontsReady;
    await progress(0.55, 'Lighting the stoves');
    buildHouses(kit, lights, addSign);
    const barnUpClose = new Kit();
    buildThreshingBarn(kit, barnUpClose, lights);
    const { lampHeads } = buildProps(scene, kit, lights, this.vegetation, addSign, this.resolution);
    reserveBusPlace();
    this.keepsakes = new Keepsakes(scene, materials, lights, this.resolution);
    lightStage(lights);
    await progress(0.66, 'Planting the forest');
    this.grove = new Grove(scene, materials, lights, this.vegetation);
    this.den = new BearDen(scene);
    this.giantsStone = new GiantsStone(scene, kit, addSign);
    this.witchesWell = new WitchesWell(scene, kit, addSign, materials, environment);
    plantVegetation(this.vegetation);
    plantBogForest(this.vegetation);
    this.bog = new Bog(scene, environment, materials, this.vegetation);
    this.gates = reserveGates(this.vegetation, lights);
    this.vegetation.finish(scene);
    for (const { x, y, z, radius } of this.vegetation.trunkFeet) kit.setFrame(x, y, z, 0).mound(0, 0, radius, 0.13);
    kit.finish(scene, materials);
    this.barnUpClose = barnUpClose.finish(scene, materials);
    this.snowman = new Snowman(scene, materials);
    const looseThings = layOutLooseThings(scene, materials);
    scatterSnowDebris(scene, materials.snow);
    this.spareLamps = keepSpareLamps(lights);
    lights.buildTextures();
    this.lights = lights;
    await progress(0.76, 'Raising the moon');
    settlePlaces(scene);
    this.bakedShadows = new BakedShadows(renderer, scene, lights, quality, { movers: [this.car.root, this.den.heap, this.giantsStone.carried], trees: this.vegetation.detail });
    await progress(0.84, 'Warming the engine');
    this.physics = new CarPhysics(this.car.car.dynamics);
    this.tracks = new TrackPainter();
    this.headShadow = new HeadlightShadow(quality.head);
    this.snowfall = new Snowfall(scene, quality.flakes);
    this.chimneySmoke = new ChimneySmoke(scene, smokeSources);
    this.puffs = new Puffs(scene);
    this.sparks = new Sparks(scene);
    this.sound = new SoundScape();
    this.car.whenChanged(({ dynamics, voice }) => {
      this.physics.dynamics = dynamics;
      this.physics.tipping.reset();
      this.sound.carVoice = voice;
    });
    this.wildlife = new Wildlife(scene, this.physics.grid, this.puffs, this.tracks, this.sound);
    this.post.lamps.push(...lampHeads);
    this.passenger = new Passenger(this.sound, { onHonk: () => this.game.state === 'title' || this.horn.ring(this.physics) });
    this.mode = new Mode({
      hasFound: (find) => this.album.found.has(find) || this.surprises.found.has(find),
      eveningsDone: () => this.keepsakes.rounds,
    });
    this.game = new Game(this.physics, this.sound, {
      mode: this.mode,
      nextIdea: () => this.todo.nextIdea,
      thanksFor: (house) => this.errands.arriveAt(house) ?? this.breakables.complaintOf(house) ?? this.stories.reins.thanks,
      onDelivery: (house) => {
        this.tips.give(house);
        this.errands.delivered(house);
        this.kratt.delivered();
        this.stories.reins.delivered();
        this.evenings.delivered(house);
        this.news.count('deliveries');
        buzz([30, 60, 30]);
        const isLast = !this.game.remaining;
        this.passenger.perform(isLast ? 'choir' : 'joy');
        this.saveRound();
      },
      onRoundFinished: () => {
        this.surprises.found.add(this.evenings.evening.find);
        return this.keepsakes.roundFinished();
      },
      onEndCard: () => this.todo.fillEndCard(),
      listProgress: () => `Muri's list: ${this.todo.progress}`,
      countSurprises: () => (this.album.size ? `Muri's album has ${this.album.tally} pictures.` : 'The village still keeps a few surprises. Try stopping in a driveway.'),
    });
    this.evenings = new Evenings(scene, this);
    this.surprises = new Surprises(this.game, this.sound, this.puffs);
    this.news = new News(this);
    this.radio = new Radio(this);
    this.stereo = new Stereo(this.radio, { onClose: () => this.leaveStereo() });
    this.sauna = soon(() => new Sauna(scene, this));
    this.trailer = soon(() => new Trailer(scene, this));
    this.horn = new Horn(scene, this);
    this.nightSky = new NightSky(this);
    this.doughnuts = new Doughnuts(this);
    this.wipers = new Wipers(this);
    this.chase = new ChaseCamera(this.camera);
    this.driversSeat = new DriversSeat(this);
    this.car.whenChanged((car) => this.chase.sitIn(car, this.car.body));
    this.choice = new Choice();
    this.drinksMenu = new DrinksMenu();
    this.indoors = new Indoors(this);
    this.iceRoad = soon(() => new IceRoad(scene, this));
    this.errands = soon(() => new Errands(scene, this));
    this.kratt = soon(() => new Kratt(scene, this));
    this.midnight = new Midnight(this);
    this.slip = new Slip(this.game);
    this.album = new Album(this, (found) => { this.game.chart.visited = visitedHouses(found); });
    this.toStart();
    this.outfit = new Outfit(this, environment);
    this.todo = new TodoList(this);
    this.album.admit(this.todo.done);
    this.garage = new Garage(this);
    this.garageVisit = new GarageVisit(this);
    this.hints = new Hints(this);
    this.breakables = new Breakables(scene, materials, this);
    this.purse = new Purse(this);
    this.tips = new Tips(this);
    this.thingsCard = new ThingsCard();
    this.bootVisit = new BootVisit(this);
    this.shopVisit = new ShopVisit(this);
    this.bus = soon(() => new Bus(scene, this));
    this.stories = {
      errands: this.errands,
      kratt: this.kratt,
      midnight: this.midnight,
      moose: soon(() => new Moose(scene, this)),
      slippers: soon(() => new Slippers(scene, this)),
      lynx: soon(() => new Lynx(scene, this)),
      busStop: soon(() => new BusStop(scene, this)),
      bus: this.bus,
      borrowedBus: new BorrowedBus(this),
      santa: soon(() => new Santa(scene, this)),
    };
    this.stories.toomas = soon(() => new TahmaToomas(scene, this));
    this.stories.carPark = nearby(CAR_PARK_AT, () => new CarPark(scene, this));
    this.stories.eksitaja = new Eksitaja(scene, this);
    this.stories.shopVan = soon(() => new ShopVan(scene, this));
    this.stories.calendar = new Calendar(scene, this);
    this.stories.pisuhand = new Pisuhand(scene, this);
    this.stories.quietStops = new QuietStops(this);
    this.stories.cassettes = new Cassettes(scene, this);
    this.stories.lostShoe = new LostShoe(scene, this);
    this.stories.breakables = this.breakables;
    this.stories.wayfinder = this.game.wayfinder = new Wayfinder(this);
    this.stories.looseThings = new LooseThings(looseThings, this);
    this.stories.nightShop = new NightShop(scene, this);
    this.stories.pastor = soon(() => new Pastor(scene, this));
    // Whoever is to get a load stands at a door that asks something else all evening.
    this.stories.flatbed = new Flatbed(this);
    this.stories.pub = new Pub(this);
    this.stories.hall = new Hall(this);
    this.stories.smithy = new Smithy(this);
    this.stories.sausages = new SausageNight(scene, this);
    // Swapping is done once at every door, so it goes before whatever else waits there all evening.
    this.stories.rehepapp = new Rehepapp(scene, this);
    this.stories.astasLorry = new AstasLorry(scene, this);
    this.stories.saunaVisit = new SaunaVisit(this);
    this.stories.queasy = soon(() => new Queasy(scene, this));
    this.stories.gifts = new Gifts(this);
    this.stories.supper = new SnowSupper(scene, this);
    this.stories.lanterns = new SnowLanterns(scene, this);
    this.stories.sparkler = new SparklerRide(scene, this);
    this.stories.gateLights = new GateLights(scene, this);
    this.stories.tractor = soon(() => new TractorChore(scene, this));
    this.weather = new Weather(this);
    await progress(0.90, 'Waking the neighbours');
    this.sightlines = new Sightlines(scene);
    this.stories.greyOne = soon(() => new GreyOne(scene, this));
    this.stories.sleeper = new Sleeper(this);
    this.stories.walkingTrees = new WalkingTrees(scene, this);
    this.stories.giant = new GiantStory(scene, this);
    this.stories.boilingWell = new BoilingWell(scene, this);
    this.stories.traffic = new VillageTraffic(scene, this);
    this.sightlines.follow(this.bus.model.root, 5.8);
    for (const root of [this.stories.tractor.tractor.root, ...this.stories.traffic.neighbours.map(({ car }) => car.root)]) this.sightlines.follow(root, 2.8);
    this.stories.races = new Races(scene, this);
    this.stories.raceEvening = new RaceEvening(this);
    this.stories.postman = soon(() => new Postman(scene, this));
    this.stories.kaljusRide = soon(() => new KaljusRide(scene, this));
    this.stories.reins = soon(() => new AtTheReins(this));
    this.stories.iceFishing = new IceFishing(scene, this);
    this.stories.oneSki = new OneSki(scene, this);
    this.stories.yesterdaysCar = new YesterdaysCar(scene, this);
    this.stories.kustasShop = new KustasShop(scene, this);
    for (const { root } of [this.stories.kustasShop.shop, this.stories.rehepapp.company, this.stories.astasLorry.waiting]) this.sightlines.follow(root, 6);
    this.stories.onItsSide = new OnItsSide(this);
    this.stories.grove = new GroveStory(this);
    this.stories.ball = new BogBall(scene, this);
    this.stories.bog = new BogStory(scene, this);
    this.stories.villageTime = new VillageTime(this);
    this.churchClock = new ChurchClock(scene, this.stories.villageTime);
    this.stories.backIn1987 = new BackIn1987(this);
    this.stories.ownWays = new OwnWays(this);
    this.stories.yards = new YardAnswers(scene, this);
    this.stories.wells = soon(() => new Wells(scene, this));
    this.mode.listeners.push(() => this.changeEvening());
    this.eveningSheet = new EveningSheet(this.mode);
    this.stories.kartTalk = new KartTalk(this, () => this.chauffeur);
    const listeners = Object.values(this.stories).filter((story) => story.hearHorn);
    this.horn.listeners.push(() => listeners.find(({ isLookingAtYou }) => isLookingAtYou)?.hearHorn(), ...listeners.map((story) => () => story.hearHorn()));
    this.deeds = new Deeds(this);
    this.stroll = soon(() => new Stroll(scene, this));
    this.map = new VillageMap(this);
    this.tour = new Tour(this);
    this.chauffeur = new Chauffeur(this);
    this.tipsy = new Tipsy(this);
    this.photo = new PhotoMode(this);
    this.wardrobe = new DressingUp(this);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.changelog = new Changelog();
    this.menuKeys = new MenuKeys(this.menus());
    this.bindInput();
    this.offerSavedRound();
    this.labelRadio();
    await progress(0.93, 'Almost there');
    await this.post.compile(scene, this.camera);
    this.advance(1 / 60);
    this.compileHidden([this.bus.model.root, this.bus.model.driver.root, ...this.wildlife.herd.map((animal) => animal.root), this.horn.boots[0].mesh, this.sauna.guest.root, this.iceRoad.pike.root, this.errands.hen.root, this.stories.wells.nakk.root, this.kratt.model.root, this.stories.moose.animal.root, this.stories.lynx.animal.root, this.stories.slippers.parcel, this.stories.santa.person.root, this.stories.santa.sack, this.stories.toomas.root, this.stories.sausages.root, ...this.stories.sausages.tools.root.children, this.stories.toomas.tiptoe.peeker.mesh, this.stories.toomas.tiptoe.door.mesh, this.stories.carPark.root, this.stories.eksitaja.sign.root, this.stories.eksitaja.wisp, this.stories.shopVan.model.root, this.stories.shopVan.customer.root, ...this.stories.calendar.roots, this.stories.quietStops.things, this.stories.pastor.root, this.stories.pastor.seated.root, this.stories.queasy.spill, ...this.stroll.roots, this.stories.tractor.tractor.root, this.trailer.root, ...this.stories.traffic.everything, this.stories.postman.root, this.stories.kaljusRide.root, this.stories.kaljusRide.devil.mesh, this.stories.iceFishing.camp.root, this.stories.oneSki.leena.root, this.stories.oneSki.fort.root, this.stories.yesterdaysCar.waiting.root, this.stories.astasLorry.waiting.root, this.stories.astasLorry.can, this.stories.kustasShop.shop.root, this.stories.kustasShop.flying.root, this.stories.kustasShop.onRack.root, this.stories.rehepapp.company.root, this.stories.grove.old.root, ...this.stories.ball.roots, this.stories.greyOne.animal.root, this.stories.giant.giant.root, this.giantsStone.carried, this.giantsStone.beneath, this.witchesWell.wet, this.witchesWell.curtain, this.witchesWell.whisk, this.den.arm, this.den.board, this.stories.races.line.root, ...this.outfit.extras.everything]);
    openTailor();
    this.renderStill();
    await progress(1, 'Ready');
  }

  // The shaders finish side by side while the village is being built. Then each draws something out of sight, which takes the graphics card a while.
  async tryShadersOn(samples) {
    const { scene, post, renderer } = this;
    const stage = new THREE.Group().add(...samples);
    scene.add(stage);
    await post.compile(scene, this.camera);
    this.vegetation.photographTrees(renderer);
    settlePlaces(scene);
    drawAll(scene, () => post.render(scene, this.camera));
    stage.removeFromParent();
  }

  compileHidden(objects) {
    const hidden = objects.filter(({ visible }) => !visible);
    for (const object of hidden) object.visible = true;
    this.settleView();
    drawAll(this.scene, () => this.drawVillage());
    for (const object of hidden) object.visible = false;
  }

  toStart() {
    const road = roads[0];
    const index = 4;
    const s = road.samples[index];
    const n = road.samples[index + 3];
    const length = Math.hypot(n.x - s.x, n.z - s.z);
    const tx = (n.x - s.x) / length;
    const tz = (n.z - s.z) / length;
    this.placeCar(s.x - tz * 1.25, s.z + tx * 1.25, Math.atan2(tx, tz));
  }

  placeCar(x, z, yaw) {
    this.physics.placeAt(x, z, yaw);
    this.pose = this.physics.snapshot();
    this.car.pose(this.pose, this.passenger.pose);
    this.chase.snap(this.physics, this.pose);
  }

  playingRatio(width, height) {
    const wanted = Math.min(devicePixelRatio || 1, this.quality.pixelRatio);
    const limit = Math.sqrt(this.quality.pixels / Math.max(1, width * height));
    return Math.min(wanted, limit) * this.scale;
  }

  resize(photoRatio) {
    const width = this.canvas.clientWidth || innerWidth;
    const height = this.canvas.clientHeight || innerHeight;
    const ratio = photoRatio ?? this.playingRatio(width, height);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const pixels = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.post.resize(pixels.x, pixels.y, this.quality.samples);
    this.post.crispen(photoRatio ? 1 : (devicePixelRatio || 1) / ratio);
    shared.uCoverageSamples.value = this.quality.samples;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.viewport.set(width, height);
    this.resolution.value.copy(pixels);
    this.snowfall.uniforms.uViewport.value.copy(pixels);
    if (this.halted) this.render();
  }

  // The one that lies on top comes first.
  menus() {
    const { changelog, album, drinksMenu, map, stereo, photo, wardrobe, indoors, game, eveningSheet, settings } = this;
    const { classList } = document.body;
    const end = $('end');
    return [
      { isOpen: () => changelog.isOpen, back: () => changelog.close(), coversGame: true, scrollsByItself: true },
      { isOpen: () => album.isOpen, root: $('album'), first: $('close-album'), scroller: $('album-pages'), press: (code) => album.press(code), back: () => album.close(), coversGame: true },
      { isOpen: () => drinksMenu.isOpen, root: $('drinks'), first: $('close-drinks'), scroller: $('drinks-list'), back: () => drinksMenu.close(), coversGame: true },
      { isOpen: () => map.isOpen, root: $('village-map'), first: $('close-map'), press: (code) => map.press(code), back: () => map.close(), coversGame: true },
      { isOpen: () => wardrobe.isOpen, root: $('wardrobe'), first: $('close-wardrobe'), scroller: $('wardrobe-racks'), press: (code) => wardrobe.press(code), back: () => wardrobe.close(), coversGame: true },
      { isOpen: () => eveningSheet.isOpen, root: $('plans'), first: $('plans').querySelector('.done'), scroller: $('plans'), back: () => eveningSheet.close(), coversGame: true },
      { isOpen: () => settings.isOpen, root: $('settings'), first: $('settings').querySelector('.done'), scroller: $('settings'), back: () => settings.close(), coversGame: true },
      { isOpen: () => stereo.isOpen, root: $('stereo'), first: $('close-stereo'), scroller: $('stereo'), back: () => stereo.close(), coversGame: true },
      { isOpen: () => photo.isOpen && photo.photo, root: $('photo-print'), first: $('photo-save'), back: () => photo.putAway(), coversGame: true },
      { isOpen: () => !photo.isOpen && classList.contains('upright'), root: $('turn'), first: $('stay-upright') },
      { isOpen: () => !photo.isOpen && this.halted, root: $('halt'), first: $('resume'), scroller: $('halt'), back: () => this.setHalted(false) },
      { isOpen: () => !photo.isOpen && end.classList.contains('on'), root: end, first: $('end-close'), back: () => end.classList.remove('on') },
      { isOpen: () => game.state === 'title' && !indoors.isAway, root: $('title'), first: $('start') },
    ];
  }

  // What opens a screen of its own, from the road or from the pause menu.
  get openers() {
    return {
      KeyF: () => this.photo.open(),
      KeyG: () => this.openGarage(),
      KeyB: () => this.openAlbum(),
      KeyN: () => this.openMap(),
      KeyO: () => this.openWardrobe(),
      KeyI: () => this.bootVisit.open(),
    };
  }

  get shortcuts() {
    return {
      KeyC: () => this.nextCamera(),
      KeyR: () => this.rescue(),
      KeyL: () => this.nextLights(),
      KeyH: () => this.honk(),
      Enter: () => this.deeds.do(),
      KeyV: () => this.stories.reins.isHeld || this.wipers.next(),
      KeyT: () => this.stories.reins.isHeld || this.radio.chooseNext(),
      KeyK: () => this.chauffeur.toggle(),
      Escape: () => this.setHalted(true),
    };
  }

  bindInput() {
    const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand', KeyQ: 'lookLeft', KeyE: 'lookRight', KeyX: 'lookBack', Enter: 'enter' };
    addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (this.menuKeys.press(event)) return;
      if (this.photo.isOpen) {
        this.photo.press(event);
        return;
      }
      const pressesControl = event.target.matches?.('select') || (event.target.matches?.('button') && ['Enter', 'Space'].includes(event.code));
      if (pressesControl) return;
      if (map[event.code]) {
        event.preventDefault();
        this.keys.add(map[event.code]);
      }
      if (event.repeat) return;
      if (event.code === 'KeyP') {
        this.setHalted(!this.halted);
        return;
      }
      const opensSomething = this.openers[event.code];
      if (opensSomething && !this.indoors.isAway) {
        opensSomething();
        return;
      }
      if (this.halted) return;
      if (this.game.state === 'title' && !this.indoors.isAway && (event.code === 'Enter' || event.code === 'Space' || map[event.code])) {
        this.begin();
        return;
      }
      if (/^(Digit|Numpad)[1-4]$/.test(event.code)) this.choice.pick(Number(event.code.at(-1)) - 1);
      if (event.code === 'KeyM') this.toggleSound();
      if (this.indoors.isAway) {
        if (this.indoors.press(event.code) || this.choice.press(event.code)) return;
        if (event.code === 'Escape') this.setHalted(true);
        return;
      }
      if (this.stroll.isGoing && event.code !== 'Escape') {
        if (!this.choice.press(event.code) && ['Enter', 'Space'].includes(event.code)) this.stroll.hurry();
        return;
      }
      this.shortcuts[event.code]?.();
    });
    addEventListener('keyup', (event) => map[event.code] && this.keys.delete(map[event.code]));
    addEventListener('blur', () => this.keys.clear());
    this.isCanvasPressed = false;
    this.canvas.addEventListener('pointerdown', () => { this.isCanvasPressed = true; });
    for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => { this.isCanvasPressed = false; });
    $('start').addEventListener('click', () => this.begin());
    $('fresh').addEventListener('click', () => this.begin(this.offers[1].round));
    $('new-evening').addEventListener('click', () => this.goToTitle());
    // Whoever picks another evening wants to play that one, not the one that was left halfway.
    for (const id of ['evening', 'calendar']) $(id).addEventListener('change', () => this.savedRound && this.offer(NEW_ROUND, this.continued(this.savedRound)));
    $('sound').addEventListener('click', (event) => { this.toggleSound(); event.currentTarget.blur(); });
    $('camera').addEventListener('click', (event) => { this.nextCamera(); event.currentTarget.blur(); });
    $('wipers').addEventListener('click', (event) => { this.wipers.next(); event.currentTarget.blur(); });
    $('rescue').addEventListener('click', (event) => { this.rescue(); event.currentTarget.blur(); });
    $('pause').addEventListener('click', (event) => { this.setHalted(true); event.currentTarget.blur(); });
    $('resume').addEventListener('click', () => this.driveOn());
    $('open-outfit').addEventListener('click', () => this.openWardrobe());
    for (const id of ['chart-button', 'open-map']) $(id).addEventListener('click', () => this.openMap());
    $('take-photo').addEventListener('click', () => this.photo.open());
    $('radio').addEventListener('click', () => this.stereo.open());
    $('muri-drives').addEventListener('click', () => {
      this.driveOn();
      this.stroll.stop();
      this.chauffeur.toggle();
    });
    $('stay-upright').addEventListener('click', () => {
      this.playsUpright = true;
      this.askToTurn();
    });
    uprightScreen.addEventListener('change', () => this.askToTurn());
    addEventListener('pointerdown', () => this.halted || this.game.state === 'title' || this.sound.resume());
    document.addEventListener('visibilitychange', () => document.hidden && this.setHalted(true));
    addEventListener('pagehide', () => this.saveRound());
    // A phone may take the graphics away from a game in the background. Everything is built afresh then, and the round goes on where it was.
    this.canvas.addEventListener('webglcontextrestored', () => location.reload());
    $('end-close').addEventListener('click', () => $('end').classList.remove('on'));
    $('end-todo').addEventListener('click', () => this.setHalted(true));
    for (const id of ['end-again', 'again']) $(id).addEventListener('click', (event) => { this.newRound(); event.currentTarget.blur(); });
    this.settings.offer('quality', (name) => this.drawWith(name), this.qualityName);
    this.settings.offer('battery', (battery) => {
      this.pacer.save(battery);
      this.resolutionGuide.startCounting();
    });
    const showFrameRate = (choice) => { this.frameMeter.isShown = choice === 'shown'; };
    showFrameRate(this.settings.offer('frame-rate', showFrameRate));
    this.glance = new Glance(this.canvas);
    this.touch = new TouchControls({
      settings: this.settings,
      onHorn: () => this.honk(),
      onLights: () => this.nextLights(),
      onNoTilt: () => this.game.say('See telefon ei tunne kallutamist.', 'This phone does not share its tilt, so the steering buttons are back.', 6),
    });
  }

  // Most of it is settled while loading, so the game opens anew. Without storage it would forget the choice, and does what it can.
  drawWith(name) {
    if (recall('quality') === name) {
      location.reload();
      return;
    }
    const { pixelRatio, samples, pixels, trees } = QUALITY[name];
    this.quality = { ...this.quality, pixelRatio, samples, pixels, trees };
    this.resize();
  }

  begin(saved = this.offers[0].round) {
    if (this.game.state !== 'title') return;
    document.body.classList.add('driving');
    const cutsToCar = this.tour.view || saved;
    if (cutsToCar) this.tour.cut();
    this.tour.end();
    if (saved) this.resumeRound(saved);
    this.sound.start();
    this.game.begin();
    this.titleBlend = cutsToCar ? 0 : 1;
    this.touch.listenForTilt();
    this.canvas.focus?.();
    keepScreenAwake(true);
    this.fillScreen().then(() => this.askToTurn());
  }

  fillScreen() {
    return fillScreen({ sideways: !this.playsUpright });
  }

  askToTurn() {
    const shouldTurn = isTouchScreen && uprightScreen.matches && !this.playsUpright && this.game.state !== 'title';
    document.body.classList.toggle('upright', shouldTurn);
    if (shouldTurn && !this.halted) {
      this.setHalted(true);
      this.haltedToTurn = true;
    } else if (!shouldTurn && this.haltedToTurn) this.setHalted(false);
  }

  setHalted(halted) {
    if (halted === this.halted || this.game.state === 'title') return;
    this.halted = halted;
    this.haltedToTurn = false;
    this.keys.clear();
    keepScreenAwake(!halted);
    document.body.classList.toggle('halted', halted);
    if (halted) {
      this.offlineCopy.lookForNewVersion();
      this.saveRound();
      this.labelRadio();
      this.todo.open();
      cancelAnimationFrame(this.nextFrame);
      this.sound.suspend();
      $('resume').focus();
      return;
    }
    this.sound.resume();
    this.canvas.focus();
    this.run();
  }

  driveOn() {
    this.fillScreen();
    this.setHalted(false);
  }

  newRound() {
    this.tidyUp(this.evenings.next);
    this.game.begin();
  }

  // Back to the start screen, where another evening or another day can be picked. The one left behind waits there too.
  goToTitle() {
    this.saveRound();
    const left = this.isWorthSaving ? this.roundSoFar() : recall('round');
    this.tour.cut();
    this.halted = this.haltedToTurn = false;
    keepScreenAwake(false);
    document.body.classList.remove('halted', 'driving');
    this.tidyUp(this.evenings.following);
    this.game.leave();
    this.slip.hide();
    this.radio.clearCaption();
    this.tipsy.clearUp();
    this.tour.waitFromNow();
    this.evenings.offerChoice();
    this.offer(NEW_ROUND, ...(left ? [this.continued(left)] : []));
    this.canvas.focus();
    this.run();
  }

  // Another kind of evening begins on the spot. Whoever is not wanted leaves, and comes back as they were.
  changeEvening() {
    const { game, evenings } = this;
    this.stories.reins.comeBack();
    if (game.state !== 'title') {
      this.stroll.stop();
      this.receive();
      this.stories.raceEvening.reset();
      game.settleState();
      game.arrangeLights();
    }
    evenings.announce();
    evenings.settle();
    if (game.state === 'title') this.offer(...this.offers.map((one) => (one.round ? this.continued(one.round) : one)));
  }

  receive() {
    for (const name of ROAMERS) {
      const story = this.stories[name];
      const isWanted = this.mode.brings(name);
      if (isWanted && this.setAside.has(name)) {
        const asTheyWere = this.setAside.get(name);
        if (asTheyWere) story.restore(asTheyWere);
        this.setAside.delete(name);
      } else if (!isWanted && !this.setAside.has(name) && !story.isAboard) {
        this.setAside.set(name, story.save());
        story.reset();
      }
    }
  }

  // Puts the village back to how an evening finds it.
  tidyUp(evening) {
    if (this.chauffeur.isDriving) this.chauffeur.handBack();
    this.stories.reins.comeBack();
    this.news.reset();
    this.choice.close();
    this.stroll.stop();
    this.game.clear();
    this.evenings.start(evening);
    this.surprises.relightChurch();
    this.passenger.settle();
    this.horn.reset();
    this.sauna.reset();
    this.doughnuts.reset();
    this.wipers.reset();
    this.iceRoad.reset();
    this.setAside.clear();
    for (const story of Object.values(this.stories)) story.reset();
    this.weather.settle();
    this.keepsakes.finishBuilding(this.physics.grid);
    this.toStart();
  }

  offerSavedRound() {
    const saved = recall('round');
    if (!saved?.game) this.offer(NEW_ROUND);
    else if (this.isFinished(saved)) this.offer(NEW_ROUND, this.continued(saved));
    else this.offer(this.continued(saved), { ...NEW_ROUND, label: 'New round' });
  }

  isFinished({ game }) {
    return game.delivered.length === this.evenings.named(game.evening).stops.length;
  }

  continued(saved) {
    const { evening, delivered } = saved.game;
    const label = this.isFinished(saved) || !this.game.delivers ? 'Keep driving' : `Continue, ${delivered.length} of ${this.evenings.named(evening).stops.length}`;
    return { label, round: saved };
  }

  // The first one is what the start button and the keyboard begin.
  offer(...offers) {
    this.offers = offers;
    this.savedRound = offers.find(({ round }) => round)?.round;
    $('start').textContent = this.mode.chosen.start ?? offers[0].label;
    $('fresh').textContent = offers[1]?.label;
    $('fresh').hidden = !offers[1];
  }

  get isWorthSaving() {
    const { state, elapsed, roamed, delivered } = this.game;
    return state !== 'title' && (elapsed + roamed > WORTH_SAVING_AFTER || delivered.size > 0 || this.surprises.found.size > 0);
  }

  saveRound() {
    this.savesAt = this.time + SAVES_EVERY;
    if (this.isWorthSaving) remember('round', this.roundSoFar());
  }

  roundSoFar() {
    const { x, z, yaw } = this.stories.reins.parked ?? this.physics;
    const stories = Object.fromEntries(Object.entries(this.stories).map(([name, story]) => [name, this.setAside.get(name) ?? story.save()]));
    return { x, z, yaw, found: [...this.surprises.found], game: this.game.save(), ...stories };
  }

  resumeRound(saved) {
    this.evenings.start(this.evenings.named(saved.game.evening));
    this.game.restore(saved.game);
    this.evenings.settle();
    this.surprises.found.restore(saved.found ?? []);
    this.album.admit(saved.found ?? []);
    this.placeCar(saved.x, saved.z, saved.yaw);
    for (const [name, story] of Object.entries(this.stories)) if (saved[name]) story.restore(saved[name]);
    this.setAside.clear();
    this.receive();
    this.weather.settle();
  }

  surviveReloads() {
    const hot = globalThis.claude?.hot;
    if (!hot) return;
    hot.snapshot?.(() => this.roundSoFar());
    const resume = (saved) => {
      if (!saved?.game || saved.game.state === 'title') return;
      this.resumeRound(saved);
      document.body.classList.add('driving');
      for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => this.sound.start(), { once: true });
    };
    if (hot.ready) hot.ready(resume);
    else resume(hot.data);
  }

  rescue() {
    if (this.stories.races.isLiningUp) return;
    this.news.count('rescues');
    this.game.freed();
    if (this.stories.reins.isHeld) {
      this.stories.reins.backToRoad();
      return;
    }
    this.physics.rescue();
    this.chase.snap(this.physics, this.physics.snapshot());
  }

  honk() {
    if (this.halted || this.indoors.isAway || this.game.state === 'title') return;
    if (this.stories.reins.isHeld) {
      this.stories.reins.neigh();
      return;
    }
    this.news.count('honks');
    this.horn.press(this.physics);
  }

  // Low, high, off, and low again.
  nextLights() {
    if (this.stories.reins.isHeld) return;
    const [wasOn, wasHigh] = [this.headlights, this.highBeam];
    this.headlights = !wasHigh;
    this.highBeam = wasOn && !wasHigh;
    if (this.surprises.beamSwitched(this.physics)) this.passenger.perform('choir');
    for (const story of Object.values(this.stories)) story.seeLamps?.();
  }

  openGarage() {
    if (this.game.state === 'title' && $('title-garage').hidden) return;
    this.stories.reins.comeBack();
    this.garageVisit.open();
  }

  openAlbum() {
    if (this.game.state === 'title') return;
    this.setHalted(true);
    this.album.open();
  }

  openMap() {
    this.lookAside(this.map, $('open-map'));
  }

  openWardrobe() {
    this.stroll.stop();
    this.stories.reins.comeBack();
    this.lookAside(this.wardrobe, $('open-outfit'));
  }

  // A look at something from the road ends back on the road, not in the pause menu.
  lookAside(screen, button) {
    if (this.game.state === 'title') return;
    const cameFromPause = this.halted;
    this.setHalted(true);
    screen.open(() => (cameFromPause ? button.focus() : this.setHalted(false)));
  }

  toggleSound() {
    const muted = this.sound.toggleMute();
    $('sound-label').textContent = muted ? 'Sound off' : 'Sound on';
    $('sound').classList.toggle('muted', muted);
  }

  leaveStereo() {
    this.labelRadio();
    $('radio').focus();
  }

  labelRadio() {
    const isOn = Boolean(this.radio.chosen);
    $('radio').querySelector('span').textContent = isOn ? 'Radio on' : 'Radio off';
    $('radio').classList.toggle('is-off', !isOn);
  }

  nextCamera() {
    if (this.chauffeur.movie.isRolling) this.chauffeur.movie.end();
    else this.chase.next();
    document.body.classList.toggle('inside', this.chase.isInside);
  }

  readInput() {
    if (this.override) return this.override;
    const has = (k) => (this.keys.has(k) ? 1 : 0);
    const input = {
      steer: has('left') - has('right') + this.touch.steer,
      throttle: Math.max(has('up'), this.touch.throttle),
      brake: Math.max(has('down'), this.touch.brake),
      handbrake: this.keys.has('hand') || this.touch.handbrake,
      look: has('lookRight') - has('lookLeft') + this.glance.aside,
      lookBack: this.keys.has('lookBack') || this.touch.lookBack,
    };
    const { pad } = this;
    if (pad) {
      const beyond = (deadZone, value) => (Math.abs(value) < deadZone ? 0 : value);
      input.steer -= beyond(0.12, pad.axes[0]);
      input.look += beyond(0.12, pad.axes[2]);
      input.throttle = Math.max(input.throttle, beyond(0.05, pad.buttons[7].value));
      input.brake = Math.max(input.brake, beyond(0.05, pad.buttons[6].value));
      input.handbrake ||= pad.buttons[0].pressed;
      input.lookBack ||= pad.buttons[3].pressed;
      if (pad.buttons[1].pressed && !this.padHorn) this.honk();
      if (pad.buttons[2].pressed && !this.padDeed) this.deeds.do();
      [this.padHorn, this.padDeed] = [1, 2].map((button) => pad.buttons[button].pressed);
    }
    this.answerWithPad();
    return input;
  }

  // Whoever is on foot holds anything at all: a finger on the picture, or a key that would drive.
  get isPressing() {
    return this.isCanvasPressed || this.holds(WALKS_ON);
  }

  get isTurningBack() {
    return this.holds(TURNS_BACK);
  }

  holds({ keys, buttons }) {
    const { pad } = this;
    return keys.some((key) => this.keys.has(key)) || Boolean(pad) && buttons.some((button) => pad.buttons[button].pressed);
  }

  get pad() {
    return navigator.getGamepads?.().find((pad) => pad?.connected && pad.mapping === 'standard');
  }

  // Each press answers one question only.
  answerWithPad() {
    const pressed = PAD_ANSWERS.findIndex((button) => this.pad?.buttons[button].pressed);
    if (pressed !== this.padAnswer && pressed >= 0) this.choice.pick(pressed);
    this.padAnswer = pressed;
  }

  advance(dt) {
    this.time += dt;
    shared.uTime.value = this.time;
    if (this.indoors.isAway) {
      this.advanceIndoors(dt);
      return;
    }
    const idle = this.game.state === 'title';
    if (idle) {
      this.tour.update(dt);
      this.offlineCopy.lookForNewVersion();
    }
    if (this.stroll.isGoing) this.answerWithPad();
    const input = idle ? this.tour.input : this.stroll.isGoing ? PARKED : this.stories.races.hold(this.chauffeur.overrule(this.readInput(), dt));
    this.input = input;
    if (this.stories.reins.isHeld) this.stories.reins.drive(dt, input);
    else this.driveCar(dt, input);
    this.updateCamera(dt, input);
    this.driversSeat.update(dt);
    this.churchClock.update();
    this.snowfall.update(dt, this.chase.velocity);
    this.puffs.update(dt);
    this.sparks.update(dt, this.physics);
    if (idle) this.wildlife.perform(dt, this.camera);
    else this.wildlife.update(dt, this.physics, this.camera);
    this.game.update(dt, this.camera, this.viewport);
    if (!idle) {
      this.surprises.update(dt, this.physics, this.wildlife.active);
      this.horn.update(dt);
      this.sauna.update(dt, this.physics);
      this.doughnuts.update(dt, this.physics);
      this.iceRoad.update(dt, this.physics);
      for (const story of Object.values(this.stories)) story.update(dt, this.headlights);
      this.deeds.update();
      this.stroll.update(dt);
      this.todo.update();
      this.garage.update(dt);
      this.slip.update();
      this.purse.update();
      this.hints.update(dt);
      if (this.stories.reins.isHeld) this.radio.hush();
      else this.radio.update(dt);
      this.tipsy.update(dt);
      this.keepsakes.update(dt, this);
      if (this.time > (this.savesAt ?? 0)) this.saveRound();
    }
    this.limelight.settle(dt);
    if (!idle || this.tour.view) this.nightSky.update(dt, this.camera);
    this.weather.update(dt);
    this.evenings.update(dt, this.radio.isOn);
    this.sound.update(this.physics);
  }

  driveCar(dt, input) {
    const { physics } = this;
    this.accumulator += dt;
    while (this.accumulator >= STEP) {
      physics.step(input, STEP);
      this.accumulator -= STEP;
    }
    this.pose = blendStates(physics.previous, physics.snapshot(), this.accumulator / STEP);
    this.car.pose(this.pose, this.passenger.update(dt, physics, this.spectacle));
    this.car.setLamps({ low: this.headlights, high: this.highBeam, brake: input.brake > 0 && !physics.reversing, reversing: physics.reversing });
    if (physics.impact > 1.2) {
      this.sound.thump(physics.impact);
      this.news.count('bumps');
      buzz(Math.min(90, 14 * physics.impact));
      this.chase.shake = Math.min(1.2, physics.impact * 0.25);
      this.shedSnow(physics.impact);
      this.trailer.jolt(physics.impact);
      this.passenger.hit(physics.impact);
      for (const story of Object.values(this.stories)) story.hit?.(physics.impact);
    }
    physics.impact = 0;
    this.shakeShrub(physics.brush);
    this.leaveTracks(dt);
    this.trailer.update(dt);
    this.wipers.update(dt);
  }

  // While somebody is indoors, the village outside stands still.
  advanceIndoors(dt) {
    this.game.passTime(dt);
    this.answerWithPad();
    this.indoors.update(dt);
    this.tipsy.update(dt);
    this.todo.update();
    this.slip.update();
    this.purse.update();
    this.sound.stayIndoors();
  }

  // And not Muri, on foot, or at the reins of a horse.
  get isAtTheWheel() {
    return !this.chauffeur.isDriving && !this.stroll.isGoing && !this.stories.reins.isHeld;
  }

  // Somebody already sits in the back.
  get isCarFull() {
    return Object.values(this.stories).some(({ isAboard }) => isAboard) || this.stories.queasy.keepsSeat || (this.evenings.carriesPeople && this.game.state === 'driving');
  }

  get shows() {
    return [this.sauna, this.iceRoad, this.evenings];
  }

  get storytellers() {
    return [...this.shows, ...Object.values(this.stories)];
  }

  get spectacle() {
    return [...this.wildlife.active, ...this.storytellers.flatMap(({ spectacle = [] }) => spectacle)];
  }

  // What the driver is busy with outside the car.
  get ownWork() {
    const { supper, lanterns, gateLights } = this.stories;
    return supper.attraction ?? lanterns.attraction ?? gateLights.attraction;
  }

  // A show comes first, then the driver's own work. Otherwise it is whatever is nearest to the car.
  get attraction() {
    for (const { attraction } of this.shows) if (attraction) return attraction;
    if (this.ownWork) return this.ownWork;
    const { x, z } = this.physics;
    const awayFromCar = (place) => Math.hypot(place.x - x, place.z - z);
    let nearest = null;
    for (const { attraction } of Object.values(this.stories)) {
      if (attraction && (!nearest || awayFromCar(attraction) < awayFromCar(nearest))) nearest = attraction;
    }
    return nearest;
  }

  updateCamera(dt, input) {
    if (this.freeCamera) return;
    if (this.tour.filming) {
      this.tour.film(this.camera, this.pose, this.viewport);
      this.chase.velocity.set(0, 0, 0);
      return;
    }
    if (this.stroll.isGoing) {
      this.stroll.film(dt, this.camera, this.viewport);
      return;
    }
    this.chase.lookOverRoof(dt, this.pose, this.spectacle, this.physics.roofLoadHeight);
    this.chase.seat = this.passenger.isDriving ? 'dog' : 'driver';
    this.chase.update(dt, this.physics, this.pose, input);
    this.chase.watch(dt, this.physics, this.pose, this.attraction, input);
    document.body.classList.toggle('staged', this.chase.isStaged);
    if (!input.look && !input.lookBack && this.chauffeur.movie.film(dt, this.pose, this.viewport)) return;
    this.stories.quietStops.film(dt, this.camera, this.viewport);
    const blend = this.game.state === 'title' ? 1 : (this.titleBlend = Math.max(0, (this.titleBlend ?? 0) - dt / 2.4));
    if (blend <= 0) return;
    const k = blend * blend * (3 - 2 * blend);
    const sway = Math.sin(this.time * 0.13) * 0.10;
    const angle = this.physics.yaw + 0.62 + sway;
    const { distance, sideways, upwards } = this.titleFraming();
    const from = new THREE.Vector3(this.pose.x + Math.sin(angle) * distance, this.pose.y + 1.05, this.pose.z + Math.cos(angle) * distance);
    from.y = Math.max(from.y, groundHeight(from.x, from.z) + 0.7);
    const chaseForward = this.camera.getWorldDirection(new THREE.Vector3());
    const aim = this.camera.position.clone().addScaledVector(chaseForward, 8);
    const titleAim = new THREE.Vector3(this.pose.x - Math.cos(angle) * sideways, this.pose.y + 0.95 - upwards, this.pose.z + Math.sin(angle) * sideways);
    this.camera.position.lerp(from, k);
    this.camera.lookAt(aim.lerp(titleAim, k));
    this.camera.updateMatrixWorld();
  }

  titleFraming() {
    const { x: width, y: height } = this.viewport;
    const portrait = width < height;
    const textShare = portrait ? 0 : Math.min(0.52, TITLE_TEXT_WIDTH / width);
    const tangent = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(5.9, CAR_VIEW_WIDTH / ((1 - textShare) * 2 * tangent * (width / height)));
    return { distance, sideways: textShare * distance * tangent * (width / height), upwards: portrait ? 0.30 * distance * tangent : -0.05 * distance * tangent };
  }

  // One broad scrape instead of wheel tracks, and snow along the whole flank.
  scrape(dt, speed) {
    const { physics, tracks } = this;
    const { stance: { wheels, size } } = physics.dynamics;
    const [sin, cos] = [Math.sin(physics.yaw), Math.cos(physics.yaw)];
    const { aside } = physics.tipping;
    const isMoving = speed > 0.3;
    wheels.forEach((_, i) => tracks.stampWheel(i, physics.x + cos * aside, physics.z - sin * aside, size.hx * 1.5, isMoving && !i ? 0.7 : 0));
    if (!isMoving || this.random() > speed * dt * 9) return;
    const along = this.random.range(-size.hz, size.hz);
    const [x, z] = [physics.x + cos * aside + sin * along, physics.z - sin * aside + cos * along];
    this.puffs.emit({ x, y: groundHeight(x, z) + 0.12, z }, { x: physics.vx * 0.5 + this.random.range(-1, 1), y: this.random.range(0.6, 1.9), z: physics.vz * 0.5 + this.random.range(-1, 1) }, { size: this.random.range(0.28, 0.52), growth: 1.4, life: this.random.range(0.6, 1.2), alpha: 0.34, gravity: 1.5 });
  }

  leaveTracks(dt) {
    const physics = this.physics;
    const speed = Math.hypot(physics.vx, physics.vz);
    if (physics.tipping.isDown) {
      this.scrape(dt, speed);
      return;
    }
    physics.dynamics.stance.wheels.forEach((wheel, i) => {
      const p = physics.wheelWorld(i);
      const locked = physics.isLocked(i);
      const strength = physics.isInAir(i) ? 0 : (locked ? 0.9 : 0.55) + 0.35 * physics.offroad + 0.3 * physics.slip;
      this.tracks.stampWheel(i, p.x, p.z, physics.dynamics.tyreOf(wheel).width + (locked ? 0.025 : 0) + physics.slip * 0.05, Math.min(1, strength));
      if (strength === 0 || isOnThreshingFloor(p.x, p.z)) return;
      const spin = physics.spinOf(i);
      const trailing = wheel.front ? 0 : physics.slip * 1.2 + physics.offroad * 0.8 + (locked ? 0.8 : 0);
      const spray = (trailing + spin * 0.9) * Math.min(1, speed / 5 + spin * 0.4) + (speed > 7 && !wheel.front ? 0.22 : 0);
      if (this.random() < spray * dt * 46) {
        const y = groundHeight(p.x, p.z) + 0.1;
        const kick = 0.5 + physics.slip;
        this.puffs.emit({ x: p.x, y, z: p.z }, { x: physics.vx * 0.35 + this.random.range(-1, 1) * kick, y: this.random.range(0.4, 1.5) * (0.6 + physics.slip), z: physics.vz * 0.35 + this.random.range(-1, 1) * kick }, { size: this.random.range(0.22, 0.42), growth: 1.3, life: this.random.range(0.5, 1.15), alpha: 0.20 + 0.18 * Math.min(1, physics.slip + physics.offroad), gravity: 1.5 });
      }
    });
    if (this.stories.quietStops.isResting) {
      this.car.breatheOut(0);
      return;
    }
    this.exhaustClock = (this.exhaustClock ?? 0) + dt * (1 + physics.throttle * 1.4);
    this.car.breatheOut(1 - this.exhaustClock / PUFF_EVERY);
    if (this.exhaustClock > PUFF_EVERY) {
      this.exhaustClock = 0;
      const { shape, pipe: { x, y, z = shape.tail - 0.12, rises = 0.22, smoke = 0.17, thins = 0.12 } } = this.car.car;
      const pipe = this.car.body.localToWorld(new THREE.Vector3(x, y, z));
      const back = shared.uTailBackward.value;
      this.puffs.emit(pipe, { x: back.x * 0.9 + physics.vx * 0.55 + 0.1, y: rises, z: back.z * 0.9 + physics.vz * 0.55 }, { size: 0.10, growth: 0.62, life: 1.5, alpha: smoke / (1 + speed * thins), gravity: -0.25 });
    }
  }

  shakeShrub(shrub) {
    const speed = Math.hypot(this.physics.vx, this.physics.vz);
    if (shrub && shrub !== this.shakenShrub && speed > 0.8) {
      const y = groundHeight(shrub.x, shrub.z);
      for (let i = 0; i < 10; i++) this.puffs.emit({ x: shrub.x + this.random.range(-0.5, 0.5), y: y + this.random.range(0.2, 1.1), z: shrub.z + this.random.range(-0.5, 0.5) }, { x: this.physics.vx * 0.3 + this.random.range(-0.6, 0.6), y: this.random.range(0.1, 0.9), z: this.physics.vz * 0.3 + this.random.range(-0.6, 0.6) }, { size: 0.24, growth: 1.1, life: 0.9, alpha: 0.24, gravity: 2.4 });
    }
    this.shakenShrub = shrub;
  }

  shedSnow(impact) {
    for (let i = 0; i < Math.min(22, impact * 5); i++) {
      const a = this.random() * 6.28;
      this.puffs.emit({ x: this.pose.x + Math.sin(this.pose.steer + this.physics.yaw) * 1.5 + Math.cos(a) * 0.7, y: this.pose.y + this.random.range(0.4, 1.4), z: this.pose.z + Math.cos(this.physics.yaw) * 1.5 + Math.sin(a) * 0.7 }, { x: Math.cos(a) * 1.6, y: this.random.range(0.4, 2), z: Math.sin(a) * 1.6 }, { size: 0.3, growth: 1.2, life: 1.0, alpha: 0.30, gravity: 3 });
    }
  }

  render() {
    this.drawPicture(CANNOT_WAIT);
    sewOn(this.camera.position);
  }

  // For a picture that somebody is going to look at for longer than one frame.
  renderStill() {
    this.drawPicture(Infinity);
  }

  // Nobody closer than that is left out, even if it takes longer.
  drawPicture(leavesOutBeyond) {
    this.renderer.info.reset();
    if (this.indoors.room) {
      this.post.render(this.indoors.room.scene, this.camera);
      return;
    }
    this.settleView();
    this.sightlines.look(this.camera.position);
    this.sightlines.draw(() => this.drawVillage());
    if (sewSeenWithin(leavesOutBeyond)) this.sightlines.draw(() => this.drawVillage());
  }

  settleView() {
    const lookingBack = this.driversSeat.settle();
    this.tracks.flush(this.renderer, this.pose.x, this.pose.z);
    settlePlaces(this.scene);
    this.bakedShadows.update();
    updateTerrainDetail(this.camera.position.x, this.camera.position.z);
    this.vegetation.detail.update(this.camera.position, this.camera, this.headShadow.camera, lookingBack);
    updateClods(this.camera.position.x, this.camera.position.z);
  }

  drawVillage() {
    if (this.headlights) this.vegetation.detail.withTreesInBeam(() => this.headShadow.render(this.renderer, this.scene));
    this.driversSeat.drawMirrors();
    this.post.render(this.scene, this.camera);
  }

  adaptResolution(frame) {
    const scale = this.resolutionGuide.scaleAfter({ ...frame, smoothGap: this.pacer.smoothGap }, this.scale);
    this.vegetation.detail.share = Math.min(this.quality.trees, this.resolutionGuide.treeDetail);
    if (scale === this.scale) return;
    this.scale = scale;
    this.resize();
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      this.nextFrame = requestAnimationFrame(loop);
      if (this.paused || document.hidden || !this.pacer.isDue(now)) return;
      const elapsed = now - last;
      last = now;
      const began = performance.now();
      this.advance(Math.min(elapsed / 1000, 0.05));
      this.render();
      if (this.game.state === 'title') this.tour.afterDrawing();
      this.album.afterDrawing();
      if (elapsed > 200) return;
      const frame = { elapsed, thinking: performance.now() - began };
      this.adaptResolution(frame);
      this.frameMeter.count(frame, this.scale);
    };
    this.nextFrame = requestAnimationFrame(loop);
  }
}

offerInstall();
$('halt-extras').after(document.querySelector('#title dl').cloneNode(true));
const application = new Application();
globalThis.harmakyla = application;
try {
  await application.load();
  document.body.classList.add('ready');
  application.surviveReloads();
  application.run();
} catch (error) {
  $('load-text').textContent = 'This game needs WebGL 2, and it could not start here.';
  console.error(error);
}
