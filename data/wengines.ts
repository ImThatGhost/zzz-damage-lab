export type WEngine = {
  id: string;
  name: string;
  rank: "S" | "A" | "B";
  specialty: string;
  exclusiveAgent: string;
  mainStat: string;
  mainLv60: string;
  subStat: string;
  subLv60: string;
  imageUrl: string;
  sourceUrl: string;
  customBuffs?: Array<{ stat: string; value: string }>;
  notes?: string;
};

// Gachabase 3.4.0 catalog values. Lv. 60 stats are shown as supplied by
// Gachabase. Supported squad passives are modeled in the damage calculator.
const rows = `
14165|Requiem Aranea|S|Anomaly|Kafka|ATK|713|Energy Regen|60%
14166|Iridescent Starsong|S|Defense|Robin|ATK|713|HP|30%
14160|Dragonfire Mirage|S|Armorer|Sunbringer|DEF|446|DEF|48%
14164|Plume of Rebirth|S|Anomaly|Phoenix|ATK|713|Anomaly Mastery|30%
14163|Incarcerating Grip|S|Attack|Severian|ATK|713|Crit Rate|24%
13022|Candlelit Scheme|A|Armorer||DEF|356|DEF|40%
14162|Crimson Moon Casket|S|Stun|Roxy|ATK|713|Energy Regen|60%
14161|Crimson Thirst|S|Armorer|Claret|DEF|431|DEF|48%
13021|Bloodmarrow Coffer|A|Armorer||DEF|356|Crit Rate|20%
13017|Catty Luck|A|Armorer||DEF|356|DEF|40%
12016|[Lunar] Semiluna|B|Armorer||DEF|282|DEF|32%
14159|Knight's Extolment|S|Attack|Sigrid|ATK|713|Crit DMG|48%
14158|Ode of Resurrected Wings|S|Anomaly|Remielle|ATK|743|ATK|36%
14155|Sol Exuvia|S|Attack|Pyrois|ATK|713|ATK|30%
14157|Chief Sidekick|S|Stun|Norma|ATK|713|Crit Rate|24%
14156|Joyau Dore|S|Anomaly|Velina|ATK|713|Energy Regen|60%
13018|Boisterous Echoes|A|Anomaly||ATK|594|Anomaly Proficiency|75
14153|Starlight Rider Faceplate|S|Rupture|Starlight - Billy|ATK|713|HP|30%
14154|Frostfall Sickle|S|Anomaly|Promeia|ATK|713|Anomaly Mastery|30%
14152|Serpentine Seeker|S|Attack|Cissia|ATK|713|Energy Regen|60%
14151|Neon Fantasies|S|Stun|Nangong Yu|ATK|713|Anomaly Mastery|30%
13020|The Simmering Pot|A|Stun||ATK|594|Impact|15%
14150|Angel in the Shell|S|Anomaly|Aria|ATK|713|Anomaly Mastery|30%
14149|Thoughtbop|S|Support|Sunna|ATK|713|Energy Regen|60%
14143|Cloudcleave Radiance|S|Attack|Ye Shunguang|ATK|743|Crit DMG|48%
14134|Half-Sugar Bunny|S|Defense|Zhao|ATK|713|HP|30%
13019|Cauldron of Clarity|A|Rupture||ATK|594|HP|25%
14148|Yesterday Calls|S|Stun|Dialyn|ATK|713|Crit Rate|24%
14147|Wrathful Vajra|S|Rupture|Banyue|ATK|713|HP|30%
14145|Dreamlit Hearth|S|Support|Lucia|ATK|713|HP|30%
14105|Kraken's Cradle|S|Rupture|Yidhari|ATK|713|HP|30%
13144|Grill O'Wisp|A|Rupture|Manato|ATK|624|HP|25%
14146|Cordis Germina|S|Attack|Seed|ATK|713|Crit Rate|24%
14130|Bellicose Blaze|S|Attack|Orphie & Magus|ATK|713|Energy Regen|60%
14141|Metanukimorphosis|S|Support|Yuzuha|ATK|713|Energy Regen|60%
14140|Practiced Perfection|S|Anomaly|Alice|ATK|713|ATK|30%
14139|Roaring Fur-Nace|S|Stun|Ju Fufu|ATK|713|ATK|30%
14137|Qingming Birdcage|S|Rupture|Yixuan|ATK|743|HP|30%
13142|Tremor Trigram Vessel|A|Defense|Pan Yinhu|ATK|624|ATK|25%
13016|Reel Projector|A|Defense||ATK|594|Impact|15%
13014|Radiowave Journey|A|Rupture||ATK|594|HP|25%
13012|Puzzle Sphere|A|Rupture||ATK|594|ATK|25%
12015|[Cinder] Cobalt|B|Rupture||ATK|475|HP|20%
14133|Flight of Fancy|S|Anomaly|Vivian|ATK|713|Anomaly Proficiency|90
14129|Myriad Eclipse|S|Attack|Hugo|ATK|713|Crit Rate|24%
14138|Severed Innocence|S|Attack|Soldier 0 - Anby|ATK|713|Crit DMG|48%
14136|Spectral Gaze|S|Stun|Trigger|ATK|713|Crit Rate|24%
13135|Box Cutter|A|Stun|Pulchra|ATK|624|Impact|15%
14132|Heartstring Nocturne|S|Attack|Evelyn|ATK|713|Crit Rate|24%
14131|Elegant Vanity|S|Support|Astra Yao|ATK|713|ATK|30%
14120|Zanshin Herb Case|S|Attack|Harumasa|ATK|713|Crit DMG|48%
14109|Hailstorm Shrine|S|Anomaly|Miyabi|ATK|743|Crit Rate|24%
13015|Marcato Desire|A|Attack||ATK|594|Crit Rate|20%
14122|Timeweaver|S|Anomaly|Yanagi|ATK|713|ATK|30%
14116|Blazing Laurel|S|Stun|Lighter|ATK|713|Impact|18%
14117|Flamemaker Shaker|S|Anomaly|Burnice|ATK|713|ATK|30%
14107|Tusks of Fury|S|Defense|Caesar|ATK|713|Impact|18%
14126|Sharpened Stinger|S|Anomaly|Jane|ATK|713|Anomaly Proficiency|90
14125|Ice-Jade Teapot|S|Stun|Qingyi|ATK|713|Impact|18%
13127|Peacekeeper - Specialized|A|Defense|Seth|ATK|624|ATK|25%
13013|Gilded Blossom|A|Attack||ATK|594|ATK|25%
14124|Riot Suppressor Mark VI|S|Attack|Zhu Yuan|ATK|713|Crit DMG|48%
14121|Weeping Cradle|S|Support|Rina|ATK|684|PEN Ratio|24%
14119|Deep Sea Visitor|S|Attack|Ellen|ATK|713|Crit Rate|24%
14118|Fusion Compiler|S|Anomaly|Grace|ATK|684|PEN Ratio|24%
14114|The Restrained|S|Stun|Lycaon|ATK|684|Impact|18%
14110|Hellfire Gears|S|Stun|Koleda|ATK|684|Impact|18%
14104|The Brimstone|S|Attack|Soldier 11|ATK|684|ATK|30%
14102|Steel Cushion|S|Attack|Nekomata|ATK|684|Crit Rate|24%
14003|Six Shooter|A|Stun||ATK|594|Impact|15%
14002|Unfettered Game Ball|A|Support||ATK|594|Energy Regen|50%
14001|Cannon Rotor|A|Attack||ATK|594|Crit Rate|20%
13128|Roaring Ride|A|Anomaly|Piper|ATK|624|ATK|25%
13115|Kaboom the Cannon|A|Support|Lucy|ATK|624|Energy Regen|50%
13113|Bashful Demon|A|Support|Soukaku|ATK|624|ATK|25%
13112|Big Cylinder|A|Defense|Ben|ATK|624|DEF|40%
13111|Drill Rig - Red Axis|A|Attack|Anton|ATK|624|Energy Regen|50%
13108|Starlight Engine Replica|A|Attack|Billy|ATK|624|ATK|25%
13106|Housekeeper|A|Attack|Corin|ATK|624|ATK|25%
13103|The Vault|A|Support|Nicole|ATK|624|Energy Regen|50%
13101|Demara Battery Mark II|A|Stun|Anby|ATK|624|Impact|15%
13011|Spring Embrace|A|Defense||ATK|594|ATK|25%
13010|Bunny Band|A|Defense||ATK|594|DEF|40%
13009|Electro-Lip Gloss|A|Anomaly||ATK|594|Anomaly Proficiency|75
13008|Weeping Gemini|A|Anomaly||ATK|594|ATK|25%
13007|Original Transmorpher|A|Defense||ATK|594|HP|25%
13006|Precious Fossilized Core|A|Stun||ATK|594|Impact|15%
13005|Steam Oven|A|Stun||ATK|594|Energy Regen|50%
13004|Starlight Engine|A|Attack||ATK|594|ATK|25%
13003|Rainforest Gourmet|A|Anomaly||ATK|594|Anomaly Proficiency|75
13002|Slice of Time|A|Support||ATK|594|PEN Ratio|20%
13001|Street Superstar|A|Attack||ATK|594|ATK|25%
12014|[Identity] Inflection|B|Defense||ATK|475|DEF|32%
12013|[Identity] Base|B|Defense||ATK|475|DEF|32%
12012|[Magnetic Storm] Charlie|B|Anomaly||ATK|475|PEN Ratio|16%
12011|[Magnetic Storm] Bravo|B|Anomaly||ATK|475|Anomaly Proficiency|60
12010|[Magnetic Storm] Alpha|B|Anomaly||ATK|475|ATK|20%
12009|[Vortex] Hatchet|B|Stun||ATK|475|Energy Regen|40%
12008|[Vortex] Arrow|B|Stun||ATK|475|Impact|12%
12007|[Vortex] Revolver|B|Stun||ATK|475|ATK|20%
12006|[Reverb] Mark III|B|Support||ATK|475|HP|20%
12005|[Reverb] Mark II|B|Support||ATK|475|Energy Regen|40%
12004|[Reverb] Mark I|B|Support||ATK|475|ATK|20%
12003|[Lunar] Noviluna|B|Attack||ATK|475|Crit Rate|16%
12002|[Lunar] Decrescent|B|Attack||ATK|475|ATK|20%
12001|[Lunar] Pleniluna|B|Attack||ATK|475|ATK|20%
`.trim();

// Officially listed engine thumbnails served from Gachabase's image CDN.
// This list follows the same 3.4.0 order as `rows` above.
const imagePaths = `
BYdJSJBshmBIEHNKSzq9yj5SMud06lPppZpXpdWQObQ/q:50/f:webp/plain/zzz/assets/da913f47ff8b89a10fc0428a4a0d0d58.png
8o2RqRNc6f9bYRj_plT_yPAUdxIUUKv_xiUlSgxadRE/q:50/f:webp/plain/zzz/assets/99cd8677cbacd45ba2bd7f3de2ee0cfe.png
cRBELnOG45fc1NBZiFeaYHyMQt6IY9vFqeRxukuEjjY/q:50/f:webp/plain/zzz/assets/55deeeba79b7105d590cad9f09cf74f6.png
gmkZt1lS1u1hqNaeV28EdGesaEHrBKPAEHY2HhsVQEQ/q:50/f:webp/plain/zzz/assets/efba3a871c23aa41b77b6acda22205bb.png
-YtfwwopNZmcr_5eLyz_OqoYFZhlRoFyl1Z3mpvKUNo/q:50/f:webp/plain/zzz/assets/aeafe4ca2f8dac9e6e8336796fbd3859.png
gvWoeHFogKiRcfb6o30Z2fdLzuSyk3f6C_ra6LVXNhE/q:50/f:webp/plain/zzz/assets/ef4339e82bded451a003b87b8d69b3c9.png
PGUipnAjqE4g1TWjWiz9pBpmrtzryxk0iuJiRYnOitY/q:50/f:webp/plain/zzz/assets/ed58473b9045bd9a3253d4e7ab39a77a.png
vusCnPvXedWbDP7TeuUTp5m3Y4v7M-SfRwqrjjYFf-I/q:50/f:webp/plain/zzz/assets/054dbddf8111990801656fe9d472bb93.png
n-a_fRE1MZChDmEUX5H9A2kpzEqzXF8C1pKcTVBK66M/q:50/f:webp/plain/zzz/assets/09b7fa4946a8d9f128b8bfaf049b0a73.png
_sU_qzy-795FpjPy7OC3kihmKdSu6LtwXB8nvp_uxG0/q:50/f:webp/plain/zzz/assets/85f6f5fc876cce73151441eb275ff93b.png
7NsAvVFPP7HDbalLVDNB_zWrPmZd0MAI1ZftSb5Xqcc/q:50/f:webp/plain/zzz/assets/f5fed5a56a6cf9dc7cace97d08c99137.png
Aybv6UXiXA-67LdBtGPXho9KQQgM1Ry2JwNOaDoywNw/q:50/f:webp/plain/zzz/assets/36295b54f56865507ea82a7212baefb2.png
ewGfgJoSqZlFghJh2_At6zkQGQl8u0Dha548dGTx-gA/q:50/f:webp/plain/zzz/assets/666ce511b668a4075535b063e0169631.png
siOMK0054WhcocW3lDurrFRaVRn3hKp1ecBmOL0LU8Y/q:50/f:webp/plain/zzz/assets/d20f73b12361462306bd5dfad3f6e571.png
gymlsVSW_sknYd6eaFHwA4oXNINk59viRcTzY85FIt8/q:50/f:webp/plain/zzz/assets/5a2cf2dd759b2d34dfefc53b34cf2d13.png
7QUBEYCS7b7Yp6sY01_O_ZKGzZvFE2jIUOZEbEnDih4/q:50/f:webp/plain/zzz/assets/7aa0df17030b57eb496afe710a8a9154.png
y9ztHIPmzxxJ1T6OJVRKm9NQqvDH6HS628iKJ8pMl7I/q:50/f:webp/plain/zzz/assets/c2c49d1d5b0b4afc21140acb47b210a2.png
YyRPUJAVqyGudmcFslFbsLP9nR3pOKmfgz4kYdrSn6E/q:50/f:webp/plain/zzz/assets/d5a19bc318468219ab4a05e10b3de5e7.png
4tiL3WeaVLle4gB1JPJT0Q3Z7i8P6ueTwBcEyNpFPxA/q:50/f:webp/plain/zzz/assets/e6cb4f655a6031b973f9521d00fc504b.png
Ne3s_tM9U11nF56-P1J7yj16rqA5zPdTjCvczTYfngo/q:50/f:webp/plain/zzz/assets/7af6e636ba39e95f2d5719f0b7721932.png
m2rsrQkcZdMwEQvtT1RPE1gBCWvA--7B3IG6JfOyl8c/q:50/f:webp/plain/zzz/assets/f3bc0e9969bf02b582c407f5145501cd.png
hnNdGCiy5igV8x42eO94r_h0citgegYtv4Kv0dTUG7w/q:50/f:webp/plain/zzz/assets/bec5f5320a806530a1dacd6f9d7799a7.png
_ltIALRVDXGtKODt41gRDbeIe5MwWKpD-cMA8bwzJBg/q:50/f:webp/plain/zzz/assets/55ed9552807e14a788c8dda58bc88af9.png
FwGWzX2VWytJ-KUAM1-yjQGKty7Ra3PXpB0ngeUepHw/q:50/f:webp/plain/zzz/assets/c3b710e09228462ab4e732b9be34fb72.png
S6CBckzeVzaOWfQ0OlHBgWrIXoBI4UtbqdF5oL84HF8/q:50/f:webp/plain/zzz/assets/9dc5e0bd082203bc089dea22531801e2.png
6tog44R5GXbg8DGgii09MbG9dKLy8RYm-S0tgTquTCs/q:50/f:webp/plain/zzz/assets/1840d6fb247bd398a0c0b4137cc63514.png
VFtBxPtTXp4dXQIuXZGla2Qmi_6YfDwANnydOaup9WI/q:50/f:webp/plain/zzz/assets/8946bd6d402a0ddece03860794d40106.png
-STkKrUa8Fq58ZeAjOtb9GMYHtJGWFx9syJiBYackAI/q:50/f:webp/plain/zzz/assets/3bd2b6c352e0361255d87711676d89e9.png
S6z39_o_jDl-rFBVCZYKJlZPQbfiP_O8TEN4ZEbqS44/q:50/f:webp/plain/zzz/assets/6d86739fa93e05c45d71c159b360dfa5.png
zTdccfForDwdq-OHkdNEbzbufXQ5IdwFe1slB4JFjpg/q:50/f:webp/plain/zzz/assets/f38016403eb29e4e3cfb6424c93fdf56.png
B-1LOWmkDRIUomum2gDuZtqQTGFJgKoSJSn8vRAih78/q:50/f:webp/plain/zzz/assets/135e135324b41d1d7ecd8941b7f92584.png
kbIQoY4n4Ne0-3ylOj9AL0ATk1hZ7PgJGqPKs8WKAz0/q:50/f:webp/plain/zzz/assets/e8722b724c39dc7d53bdd43cd778589d.png
VTFY3dC0uNMHUL_8cKhU6-_9EJp562dW3cRcLNIDrgs/q:50/f:webp/plain/zzz/assets/67ce90c9825d6e9a221695e18dcf4aab.png
00pw2YzMcewhBBxDTtPASLcRt2smKGay2wJmQY0G5zc/q:50/f:webp/plain/zzz/assets/80a407852f593323ffc573e310d910d3.png
hXizzPg957AfefZA_Sm6UPb7CuZ_7neiI_sVO4EXGx8/q:50/f:webp/plain/zzz/assets/e51306de99feef0dc0414a2550ed812d.png
VY1dikRkITq0Qnnx9f5MT_gp-slHtGFSpoGAI8Fbv88/q:50/f:webp/plain/zzz/assets/160699724d476a440baaef5c2fbd98c3.png
6Ej3EH27AqpRZMEqiG__7qaBRSrQBMHsfOrpNFnN-2U/q:50/f:webp/plain/zzz/assets/13ceb871402f467015a770caba4ea4c8.png
qFyv5WNwOEacoj5AdBPwACbh_92XI0hWiotv-ww5hgg/q:50/f:webp/plain/zzz/assets/17b9827c9f910fa917ecc24d1e4b2127.png
8ON-RFTGl7RZZFmwP5UFMfo9LMb0C7l_115w58KfUR4/q:50/f:webp/plain/zzz/assets/358fad32981a83ad6c5b8a73449b08f8.png
9zj04hYk_0yOoEroR5QCMRYm1PeLKxEYESmAWRrkJhE/q:50/f:webp/plain/zzz/assets/b35aae828470bdeec5026509924c0b27.png
hAsh5-1dTCZvcY55dYNM8E0U-yhMrdFOjMjbRtZf_CE/q:50/f:webp/plain/zzz/assets/4ab4189f345538854880fe1555020880.png
t-hlRFK2jGuZOrUnuHY3GcHvRBMdAui1nJ4zWjS2nlk/q:50/f:webp/plain/zzz/assets/09d275ffdaa69257f59feab727895eb9.png
YNUdchWi9okDlQW-vMItDqRM0rL9tkqBv0tYTPFcwb8/q:50/f:webp/plain/zzz/assets/053b5b387a0ea5acf43dc7a25a8d28d4.png
FSJ2mK7J0yXVoIFJU-LVXW7vYa8Ip6W9N8n_gPTT3cM/q:50/f:webp/plain/zzz/assets/ac709971fb07c0aa95d8c82864ec07.png
Pcn92hx078B58ONeWg5FDitgcXmF06f3-jGNEZn4NiY/q:50/f:webp/plain/zzz/assets/4b466bf0bd485deaa40aca30282c155b.png
w7hVLaOz9R2oOLDE-7w6bqzI1bi8ClTsreodbWAIerE/q:50/f:webp/plain/zzz/assets/b293c1fd33e5991b7129588fa5d1e14c.png
yHnwkpz1g5c2dneMYpeuUctF0-m8lEiaokiMSU6xiHg/q:50/f:webp/plain/zzz/assets/3c28e88b58bd56f4ece69daed2c4d64f.png
hRIoJGlzWyldM1OIFsB-6aoMuJqMvOR-oOMfZMyLapE/q:50/f:webp/plain/zzz/assets/82842e406c29dfd5ea8bec3aa2094ad1.png
VYNDdb7twEA9VbYgTlsC_loFJYJTcsTN8x6XoZKHvHg/q:50/f:webp/plain/zzz/assets/a3cb3c9bf94511ff6b0e60cffa847cda.png
sjuW5dRl7GV3-ReuQ1i8CIYWBPStMIHckm6vTTW4uqc/q:50/f:webp/plain/zzz/assets/1b0d617b9428b4d9da4d82f7d9a4bcd0.png
CSMq269jWmnqUduh0xwRYFFplYjxa-UlH4c81myPL1c/q:50/f:webp/plain/zzz/assets/e94f2b64133da2fc2d9223f3e2453d85.png
YFNUpSyY5UKb1bkpjedXPEPWFnZ89LsZa1wFkNd-_rI/q:50/f:webp/plain/zzz/assets/06b468abb5f0be162037d292a8f4944d.png
QdS1KpBNvfpiYma7Z39JFMiZiDxm-2ZvSCbYTfJJRxk/q:50/f:webp/plain/zzz/assets/ff98a9df7e5520ed535530088f8e343a.png
IBo38CZU0cpJ4m0dfXJL-WUWxkamXFsYKuB3jhzJkPs/q:50/f:webp/plain/zzz/assets/042a8023b883c1584c775e69e5c25e39.png
8lY_h_K1e7tZtj3HASIYCsBJKjYwp0kSMIffBbIAHOM/q:50/f:webp/plain/zzz/assets/ecaf8ef1e0c48f2f1d36f30177f3fb8d.png
6MTKOclG6swqORDK_evpIs-TqiRaQvQThUFClgOjxU4/q:50/f:webp/plain/zzz/assets/f682f46d986d367fb8b5d08e40fda08b.png
nBe_71QvpS0osKyXxW3ZuTKAu1gqjUcuU9Mmq7mtDSE/q:50/f:webp/plain/zzz/assets/bc5ce213bb85e00a80152bf7099f3a60.png
dCtYtp7y6MJA8F-HQRfMVlcpSvxY5OOuhSt26a7ltf8/q:50/f:webp/plain/zzz/assets/8fc827575cce61242165f83b72920a34.png
lBlC_dffVQv7T6BPmWcMjtlC2zfXovjxY-XPbzwmxgU/q:50/f:webp/plain/zzz/assets/cbb0f37c25a8831219f10aeca4ab1003.png
ER5ByyKPwUGO8Gslbm-Y4b9Bq0n__ko2AEeAZDWIJlk/q:50/f:webp/plain/zzz/assets/1d18f1a4afa9ba1e62c249771eb3cc9d.png
jP8hCDC_IDRsb_HxHPc4Zf7JQmxJn1yJDMTWeiitPsw/q:50/f:webp/plain/zzz/assets/9e0f33ca8bea613253ab4bdbf1382cf5.png
r5OwQgJkBvgRd8CbwbemnL2-AR84oS3WXGR9HfPxDSA/q:50/f:webp/plain/zzz/assets/8ab307778bd8f4e6c5b4e3848299568e.png
soyc_v9o_pI-ZRMK6mfW1nRfgiAGXc0kUjgPVWWkkwc/q:50/f:webp/plain/zzz/assets/af509e14fe5ad4a8a039ac1e9870a56b.png
Z7OujShIJJe8vs-CjitqujVngy88yQVijLcy-S6fAGM/q:50/f:webp/plain/zzz/assets/1526103ea9f6762e69253a3a8c0c8140.png
ZwZtYnmCXPFSLjouFut1TRQH6IbiFZw_Ruj_NdZ8b-c/q:50/f:webp/plain/zzz/assets/a6357fc67178750d6adf92a78b1138a9.png
v55xyP6cM99_HXX0JYFx_b7O4Zevj0szv9aaMewzS0A/q:50/f:webp/plain/zzz/assets/20bdfa5efb5af706cebdbdbfd3ab8f02.png
IZfdDCRld-9WXNH7aevx-zfLvkJ9NNHfMG8ecyvryV4/q:50/f:webp/plain/zzz/assets/11d5c4ddb777c680101623d4172916e3.png
7romhhWFHbRnQOD-2WhrBgr23_I0x1gF1Ib1YPmSzvU/q:50/f:webp/plain/zzz/assets/aeb70dd387c2f6e83cec032d69edd0b5.png
zogThz4-QdGHYw5KOAxEBsKRuRV2yi4qeY1GgeSNLKs/q:50/f:webp/plain/zzz/assets/ba0530611b1bb95672f43e01ab76f9c0.png
3DA8xlABDvCKCzCZGW9MIVxaHCfrQdXLF9aBLlfsNe4/q:50/f:webp/plain/zzz/assets/8495e7138ab85a9fa2acdd55b265ea27.png
jmlh0VRSbYwMLwS5AXVkSNq4YKRQYGpSlWaw0fwvHvU/q:50/f:webp/plain/zzz/assets/d40dade962a3c831e3c4e1d74c8740b5.png
0dfTOHIZt798SoCdJ08KI0cEV4BOZgGuBOtuoeyxluo/q:50/f:webp/plain/zzz/assets/e5f4c1d2e02718857d621837002ac150.png
O6AGe2-id7XllVb8mSllZa3N3RHosZJf2mSgDlF5QsI/q:50/f:webp/plain/zzz/assets/f05a88c73ba04bc57e836c43b96af5dc.png
4_AkGZKWz8K5KcQNYdmngVU3e-Tw2VWYz-0wnIL2di8/q:50/f:webp/plain/zzz/assets/79d4868f67c1ff25ea787cc441277f89.png
Ye3UzADMG7ABCXSGifawispzbiKQr63LdZGx9SKMQFs/q:50/f:webp/plain/zzz/assets/655191fa75828e06eec7439ef414e179.png
2R2xZAsF9wmn8aCPjfTPAxhLjoOf_4xx7YDUIeXPfJY/q:50/f:webp/plain/zzz/assets/b4f2f36c1c8954a015c6db92bbd09a01.png
pSNIzGpBOaK0bLlwcz8DSEGjgEMlGzXyI6iKoLZrTaI/q:50/f:webp/plain/zzz/assets/95a518c1986d0fd276e89c22a675fe15.png
X1QPuT0GYFnN3dfsAcYpp3zUcO5mnPfcCcj6yEhEZIQ/q:50/f:webp/plain/zzz/assets/71258abab60d8efc69bbfb3267908f31.png
wJrvGWiuWqgLvEdjpnlxoNRiljeaULghsnqFkl4UttI/q:50/f:webp/plain/zzz/assets/f1124912de831f20accd1982182a061d.png
kkUWG922w_6I0iSLH9SXMQv0VvuXoGl9-zoY8Zsx4Hk/q:50/f:webp/plain/zzz/assets/66b529d990e16936a964c02701623ec4.png
BKg3kG0mEExe_8xVOewgc77zsKNNfjCb-EvBtF90XA0/q:50/f:webp/plain/zzz/assets/e68edb4881f0f7047442c49b5c25a6f4.png
HI-xq0WLP5F5TSNf4cMUlRp_IbSe-PXj4BB2DV4G-BI/q:50/f:webp/plain/zzz/assets/e2de6112e02d26320dbf5ccd0729aa12.png
3nDOUbzylyEZMv9MAjX3RuCop_-fuVo7Rd4H035n0oM/q:50/f:webp/plain/zzz/assets/868d1f12cc11d31b585527ab7589bc60.png
AZzg5lJNiUV1lq8qnT-vuIIsn5Rh2zyLbeqG0pA1hAI/q:50/f:webp/plain/zzz/assets/c9cab4c22adeb77f310dca9267f904d7.png
D2R_Puu6abioSCOAGFVAKANlQyC0Rj-IF8TwBuCD8i8/q:50/f:webp/plain/zzz/assets/c865b7a5f0078e4429825e26b10179fb.png
X8Xvaoore8JHNbupofTpdJFYgFsCkAx_t4HezJOF8AA/q:50/f:webp/plain/zzz/assets/7246f8f83c5e03f86332948bc1590b03.png
uNcqBl1UsCmMQBLwOAEuniNmKHLzCp0Y2OxLYClGfrI/q:50/f:webp/plain/zzz/assets/c62812abf49a19e222850f275695a4dc.png
FZmurbD1sO6yHJiUiHyHwV_5CC8YGiF_Lf87t-98kSw/q:50/f:webp/plain/zzz/assets/ec034a2c1b5b0454ed9a1d5ac18b44d9.png
8-HasSO_w8GKy_07jm9WFQ06WRPj8CCLoPgEpyT6S0E/q:50/f:webp/plain/zzz/assets/83ce627b804a9a7a8e8fefd885cfca55.png
ZsSOsV4yrNYWjSsTkOltmucHwQDKvVxN1Lp3S2pF_hI/q:50/f:webp/plain/zzz/assets/44e5d2e344b90a213c0e8352749b6005.png
OXoWUaKGCAJUhKHAtb7ROJurAs3TU0PvLPfZ1wHYZsE/q:50/f:webp/plain/zzz/assets/c2ef1d7f9f76ac55ec10e3fc361d2530.png
FvYwjxltkKW6iPN-UJL6zHafNsd9BeDcIhvtK-bUS8k/q:50/f:webp/plain/zzz/assets/a12cb53559ef1c9f298c6c5b38091984.png
M0u1-7LcpXlQNDNCtnx2TljWYg_mZUjMppN7Sd9yaAI/q:50/f:webp/plain/zzz/assets/bd7be73f3c4dfbea8be90e75ab29d9f5.png
mtVUUaXfbhra6ooJyjH3JjfJb33q-PsOaFJQby_ZrII/q:50/f:webp/plain/zzz/assets/1a6eb6a69923a61b3a2e415f64ea4d13.png
hKHqJtR1LdY133ncmqbUxWjueud70dvdAci0QXNTVgs/q:50/f:webp/plain/zzz/assets/c812487c40c1f4d1157723a22a4d1bb7.png
Ft2sI6mNvb869HEmF9-5mYcfy4kUfdq1lO8lEAUkUZw/q:50/f:webp/plain/zzz/assets/29820b05da7705e5b231cb8c4dd8a085.png
VcqXksBrIsLfquz_9UPWLkZ-8tQHOhTm74fpc1kfU4s/q:50/f:webp/plain/zzz/assets/13d299a76497bd02b0be1b640e275a4c.png
XikLW43lw0vvnupeg-VGSeKMJ7Tf9RHm_PFu-av5SDA/q:50/f:webp/plain/zzz/assets/cb47eecf2a34ad37dca21109ba569e9f.png
fO2zh15ew7Hztg6f2Yfm4JcMy0pxpvqrEeXjmrWbmBI/q:50/f:webp/plain/zzz/assets/e86576666c3550b8b8f33b779c3a0589.png
zBvxWKIuAXB5WQ8oEL_5K5Y4UZxVHzoxlcOBEEffT3Q/q:50/f:webp/plain/zzz/assets/8ed6d245be77c9255a7e342c325b1148.png
opCdylLpehzsa7KDGAbPccvhfSGih32wVSVQTku8TlM/q:50/f:webp/plain/zzz/assets/e12cfc5aa2c0cfbe5c0d35abf55fb916.png
T2QQ-fAFLFuyPQiDdZAZpeQW0qh_fPENpUXKTuvuN1M/q:50/f:webp/plain/zzz/assets/2dc915436404eba8bc6fce52d8a1e7c3.png
Hq48y5DhqDv4YrbF6ahEEhcL9msVNzt-D0S8YPdj0mU/q:50/f:webp/plain/zzz/assets/0aee40ab7e52dee5966e10f887e44f2e.png
vVgyRNCxOnxxMc3t_JcyP_1r2MVtmk7I5a40Q29obWs/q:50/f:webp/plain/zzz/assets/ca98a010caf2296416685e53712ce927.png
WlzV-hUPbLUtYM_1RYRMlROWykE55A9ZLWiHrPBAbLg/q:50/f:webp/plain/zzz/assets/414819d94ae43be4264c0b0bf8084546.png
c2tmv-bzUyjP1qkUICg9ueEUQwB0qd_OCaHoVWCXm5g/q:50/f:webp/plain/zzz/assets/2ac34fef5613e2b3d838e971b6981af0.png
`.trim().split("\n");

export const wEngines: WEngine[] = rows.split("\n").map((line, index) => {
  const [id, name, rank, specialty, exclusiveAgent, mainStat, mainLv60, subStat, subLv60] = line.split("|");
  const slug = name.toLowerCase().replaceAll("'", "").replaceAll("&", "and").replaceAll("[", "").replaceAll("]", "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return {
    id,
    name,
    rank: rank as WEngine["rank"],
    specialty,
    exclusiveAgent,
    mainStat,
    mainLv60,
    subStat,
    subLv60,
    imageUrl: `https://i.gachabase.net/${imagePaths[index]}`,
    sourceUrl: `https://zzz.gachabase.net/w-engines/${id}/${slug}/release/3.4.0?lang=en`,
  };
});

