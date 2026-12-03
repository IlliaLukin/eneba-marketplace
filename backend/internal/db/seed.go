package db

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

type seedSeller struct {
	Name         string
	Slug         string
	Rating       float64
	ReviewsCount int
	Verified     bool
}

type seedProduct struct {
	Slug        string
	Title       string
	Description string
	Platform    string
	Region      string
	DRM         string
	Genre       string
	CoverURL    string
	ReleaseYear int
	SalesCount  int
	BaseCents   int
}

type seedBlock struct {
	Key       string
	Type      string
	Title     string
	Subtitle  string
	SortOrder int
	Config    map[string]any
}

var defaultSellers = []seedSeller{
	{Name: "PixelVault", Slug: "pixelvault", Rating: 4.96, ReviewsCount: 18420, Verified: true},
	{Name: "InstantLoot", Slug: "instantloot", Rating: 4.93, ReviewsCount: 24150, Verified: true},
	{Name: "NordicKeys", Slug: "nordickeys", Rating: 4.89, ReviewsCount: 9310, Verified: true},
	{Name: "KeyMaster Pro", Slug: "keymaster-pro", Rating: 4.84, ReviewsCount: 11790, Verified: true},
	{Name: "GameForge EU", Slug: "gameforge-eu", Rating: 4.78, ReviewsCount: 4120, Verified: true},
}

var defaultProducts = []seedProduct{
	{
		Slug: "cyberpunk-2077-steam-global", Title: "Cyberpunk 2077",
		Description: "An open-world, action-adventure RPG set in the dark future of Night City — a dangerous megalopolis obsessed with power, glamor, and ceaseless body modification.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1091500/library_600x900_2x.jpg", ReleaseYear: 2020, SalesCount: 1540, BaseCents: 5999,
	},
	{
		Slug: "elden-ring-steam-global", Title: "Elden Ring",
		Description: "Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1245620/library_600x900_2x.jpg", ReleaseYear: 2022, SalesCount: 1890, BaseCents: 5999,
	},
	{
		Slug: "the-witcher-3-wild-hunt-complete-steam-global", Title: "The Witcher 3: Wild Hunt - Complete Edition",
		Description: "Become Geralt of Rivia, a monster slayer for hire, and explore a war-torn fantasy world in this acclaimed open-world RPG with both expansions included.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/292030/library_600x900_2x.jpg", ReleaseYear: 2015, SalesCount: 2120, BaseCents: 4999,
	},
	{
		Slug: "red-dead-redemption-2-pc-global", Title: "Red Dead Redemption 2",
		Description: "America, 1899. Arthur Morgan and the Van der Linde gang are outlaws on the run across the rugged heartland of America.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1174180/library_600x900_2x.jpg", ReleaseYear: 2019, SalesCount: 1730, BaseCents: 5999,
	},
	{
		Slug: "baldurs-gate-3-steam-europe", Title: "Baldur's Gate 3",
		Description: "Gather your party and return to the Forgotten Realms in a tale of fellowship and betrayal, sacrifice and survival, and the lure of absolute power.",
		Platform: "Steam", Region: "EUROPE", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1086940/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 1680, BaseCents: 5999,
	},
	{
		Slug: "grand-theft-auto-v-premium-pc-global", Title: "Grand Theft Auto V: Premium Edition",
		Description: "Experience Rockstar Games' critically acclaimed open-world blockbuster plus Grand Theft Auto Online and the Criminal Enterprise Starter Pack.",
		Platform: "PC", Region: "GLOBAL", DRM: "Rockstar Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/271590/library_600x900_2x.jpg", ReleaseYear: 2015, SalesCount: 2450, BaseCents: 2999,
	},
	{
		Slug: "hogwarts-legacy-steam-europe", Title: "Hogwarts Legacy",
		Description: "Experience Hogwarts in the 1800s. Make allies, battle Dark wizards, and ultimately decide the fate of the wizarding world.",
		Platform: "Steam", Region: "EUROPE", DRM: "Steam Key", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/990080/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 1210, BaseCents: 5999,
	},
	{
		Slug: "god-of-war-ragnarok-steam-global", Title: "God of War Ragnarök",
		Description: "Embark on a mythic journey for answers and allies as Kratos and Atreus face the looming Norse apocalypse across the Nine Realms.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2322010/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 980, BaseCents: 5999,
	},
	{
		Slug: "helldivers-2-steam-europe", Title: "HELLDIVERS 2",
		Description: "The Galaxy's Last Line of Offence. Enlist in the Helldivers and join the fight for freedom across a hostile galaxy in a fast, frantic third-person shooter.",
		Platform: "Steam", Region: "EUROPE", DRM: "Steam Key", Genre: "Shooter",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/553850/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1410, BaseCents: 3999,
	},
	{
		Slug: "counter-strike-prime-status-steam-global", Title: "Counter-Strike 2: Prime Status Upgrade",
		Description: "Unlock Prime matchmaking, exclusive souvenir drops, weapon cases, and weekly care packages on Steam.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Shooter",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/730/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 1320, BaseCents: 1499,
	},
	{
		Slug: "hades-ii-steam-global", Title: "Hades II",
		Description: "Battle beyond the Underworld using dark sorcery to take on the Titan of Time in this bewitching sequel to the award-winning rogue-like dungeon crawler.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1145350/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 890, BaseCents: 2999,
	},
	{
		Slug: "hollow-knight-steam-global", Title: "Hollow Knight",
		Description: "Forge your own path in Hollow Knight! An epic action adventure through a vast ruined kingdom of insects and heroes.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/367520/library_600x900_2x.jpg", ReleaseYear: 2017, SalesCount: 1640, BaseCents: 1499,
	},
	{
		Slug: "ghost-of-tsushima-directors-cut-steam-global", Title: "Ghost of Tsushima DIRECTOR'S CUT",
		Description: "A storm is coming. Venture into the complete Ghost of Tsushima experience on PC with Jin Sakai's open-world samurai epic.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2215430/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1090, BaseCents: 5999,
	},
	{
		Slug: "ea-sports-fc-25-ps5-europe", Title: "EA SPORTS FC 25",
		Description: "Experience more ways to win for the club on PlayStation 5 with 5v5 Rush, FC IQ tactical overhauls, and Ultimate Team.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "Sports",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2669320/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1180, BaseCents: 6999,
	},
	{
		Slug: "spider-man-2-ps5-europe", Title: "Marvel's Spider-Man 2",
		Description: "Spider-Men Peter Parker and Miles Morales face the ultimate test of strength inside and outside the mask as they fight to save Marvel's New York.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2651280/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 950, BaseCents: 6999,
	},
	{
		Slug: "last-of-us-part-i-ps5-us", Title: "The Last of Us Part I",
		Description: "Experience the emotional storytelling and unforgettable characters of Joel and Ellie, rebuilt from the ground up for PlayStation 5.",
		Platform: "PlayStation", Region: "US", DRM: "PSN Key", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1888930/library_600x900_2x.jpg", ReleaseYear: 2022, SalesCount: 740, BaseCents: 6999,
	},
	{
		Slug: "forza-horizon-5-xbox-global", Title: "Forza Horizon 5",
		Description: "Your Ultimate Horizon Adventure awaits! Explore the vibrant and ever-evolving open world landscapes of Mexico in hundreds of the world's greatest cars.",
		Platform: "Xbox", Region: "GLOBAL", DRM: "Xbox Live", Genre: "Sports",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1551360/library_600x900_2x.jpg", ReleaseYear: 2021, SalesCount: 1360, BaseCents: 5999,
	},
	{
		Slug: "xbox-game-pass-ultimate-1-month-global", Title: "Xbox Game Pass Ultimate - 1 Month",
		Description: "Play hundreds of high-quality games with friends on console, PC, and cloud, plus EA Play membership included.",
		Platform: "Xbox", Region: "GLOBAL", DRM: "Xbox Live", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1240440/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 2890, BaseCents: 1799,
	},
	{
		Slug: "starfield-xbox-europe", Title: "Starfield",
		Description: "Create any character you want and explore with unparalleled freedom as you embark on an epic journey to answer humanity's greatest mystery.",
		Platform: "Xbox", Region: "EUROPE", DRM: "Xbox Live", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1716740/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 630, BaseCents: 6999,
	},
	{
		Slug: "minecraft-java-bedrock-pc-global", Title: "Minecraft: Java & Bedrock Edition",
		Description: "Create, explore, and survive alone or with friends across platforms with both Java and Bedrock editions included in one key.",
		Platform: "PC", Region: "GLOBAL", DRM: "Microsoft Store", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1672970/library_600x900_2x.jpg", ReleaseYear: 2022, SalesCount: 2560, BaseCents: 2999,
	},
	{
		Slug: "nintendo-switch-online-12-months-europe", Title: "Nintendo Switch Online - 12 Months",
		Description: "Enjoy online multiplayer, cloud saves, and a growing library of classic NES, SNES, and Game Boy titles on Nintendo Switch.",
		Platform: "Nintendo", Region: "EUROPE", DRM: "Nintendo eShop", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2139460/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1120, BaseCents: 1999,
	},
	{
		Slug: "stardew-valley-nintendo-us", Title: "Stardew Valley",
		Description: "You've inherited your grandfather's old farm plot in Stardew Valley. Armed with hand-me-down tools and a few coins, begin your new life.",
		Platform: "Nintendo", Region: "US", DRM: "Nintendo eShop", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/413150/library_600x900_2x.jpg", ReleaseYear: 2017, SalesCount: 1470, BaseCents: 1499,
	},
	{
		Slug: "steam-gift-card-50-eur-europe", Title: "Steam Gift Card 50 EUR",
		Description: "Instant Steam Wallet top-up for European accounts. Redeem on Steam to buy games, DLC, software, and community market items.",
		Platform: "Steam", Region: "EUROPE", DRM: "Steam Key", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1172470/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 3120, BaseCents: 5000,
	},
	{
		Slug: "psn-gift-card-50-usd-us", Title: "PlayStation Store Gift Card 50 USD",
		Description: "Add 50 USD funds to your US PlayStation Network wallet instantly to purchase games, add-ons, and PlayStation Plus subscriptions.",
		Platform: "PlayStation", Region: "US", DRM: "PSN Key", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2050650/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1950, BaseCents: 5000,
	},
	{
		Slug: "sekiro-shadows-die-twice-steam-global", Title: "Sekiro: Shadows Die Twice - GOTY Edition",
		Description: "Carve your own clever path to vengeance in the critically acclaimed action-adventure from FromSoftware.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/814380/library_600x900_2x.jpg", ReleaseYear: 2019, SalesCount: 1420, BaseCents: 5999,
	},
	{
		Slug: "doom-eternal-steam-global", Title: "DOOM Eternal",
		Description: "Hell's armies have invaded Earth. Become the Slayer in an epic single-player campaign to conquer demons across dimensions.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Shooter",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/782330/library_600x900_2x.jpg", ReleaseYear: 2020, SalesCount: 1290, BaseCents: 3999,
	},
	{
		Slug: "monster-hunter-world-steam-global", Title: "Monster Hunter: World",
		Description: "Welcome to a new world! Take on the role of a hunter and slay ferocious monsters in a living, breathing ecosystem.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/582010/library_600x900_2x.jpg", ReleaseYear: 2018, SalesCount: 1510, BaseCents: 2999,
	},
	{
		Slug: "skyrim-special-edition-steam-global", Title: "The Elder Scrolls V: Skyrim Special Edition",
		Description: "Winner of more than 200 Game of the Year Awards, Skyrim Special Edition brings the epic fantasy to life in stunning detail.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/489830/library_600x900_2x.jpg", ReleaseYear: 2016, SalesCount: 2340, BaseCents: 3999,
	},
	{
		Slug: "black-myth-wukong-steam-global", Title: "Black Myth: Wukong",
		Description: "An action RPG rooted in Chinese mythology. Set out as the Destined One to uncover the obscured truth beneath a glorious legend.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2358720/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1840, BaseCents: 5999,
	},
	{
		Slug: "deep-rock-galactic-steam-global", Title: "Deep Rock Galactic",
		Description: "A 1-4 player co-op FPS featuring badass space Dwarves, 100% destructible environments, procedurally-generated caves, and endless hordes of alien monsters.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Shooter",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/548430/library_600x900_2x.jpg", ReleaseYear: 2020, SalesCount: 1150, BaseCents: 2999,
	},
	{
		Slug: "fallout-4-goty-pc-global", Title: "Fallout 4: Game of the Year Edition",
		Description: "As the sole survivor of Vault 111, you enter a world destroyed by nuclear war with all six official add-ons included.",
		Platform: "PC", Region: "GLOBAL", DRM: "GOG Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/377160/library_600x900_2x.jpg", ReleaseYear: 2017, SalesCount: 1490, BaseCents: 3999,
	},
	{
		Slug: "terraria-steam-global", Title: "Terraria",
		Description: "Dig, fight, explore, build! Nothing is impossible in this action-packed 2D sandbox adventure game.",
		Platform: "Steam", Region: "GLOBAL", DRM: "Steam Key", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/105600/library_600x900_2x.jpg", ReleaseYear: 2011, SalesCount: 2610, BaseCents: 999,
	},
	{
		Slug: "horizon-forbidden-west-ps5-europe", Title: "Horizon Forbidden West Complete Edition",
		Description: "Join Aloy as she braves the Forbidden West — a majestic but dangerous frontier that conceals mysterious new threats.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2420110/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 920, BaseCents: 5999,
	},
	{
		Slug: "resident-evil-4-ps5-europe", Title: "Resident Evil 4 Remake",
		Description: "Survival is just the beginning. Six years have passed since the biological disaster in Raccoon City in this modernized classic.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "Action",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2050650/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 1340, BaseCents: 5999,
	},
	{
		Slug: "street-fighter-6-ps5-global", Title: "Street Fighter 6",
		Description: "Here comes Capcom's newest challenger! Powered by RE ENGINE, Street Fighter 6 spans World Tour, Fighting Ground, and Battle Hub.",
		Platform: "PlayStation", Region: "GLOBAL", DRM: "PSN Key", Genre: "Sports",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1364780/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 780, BaseCents: 5999,
	},
	{
		Slug: "persona-5-royal-ps5-europe", Title: "Persona 5 Royal",
		Description: "Don the mask of the Phantom Thieves of Hearts and experience the award-winning RPG phenomenon.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1687950/library_600x900_2x.jpg", ReleaseYear: 2022, SalesCount: 860, BaseCents: 5999,
	},
	{
		Slug: "sea-of-thieves-xbox-global", Title: "Sea of Thieves: 2024 Edition",
		Description: "Sea of Thieves offers the essential pirate experience, from sailing and fighting to exploring and looting.",
		Platform: "Xbox", Region: "GLOBAL", DRM: "Xbox Live", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1172620/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1230, BaseCents: 3999,
	},
	{
		Slug: "diablo-iv-pc-global", Title: "Diablo IV",
		Description: "The endless battle between the High Heavens and the Burning Hells rages on as Lilith returns to Sanctuary.",
		Platform: "PC", Region: "GLOBAL", DRM: "Battle.net", Genre: "RPG",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2344520/library_600x900_2x.jpg", ReleaseYear: 2023, SalesCount: 1470, BaseCents: 4999,
	},
	{
		Slug: "nba-2k25-xbox-europe", Title: "NBA 2K25",
		Description: "Command every court with authenticity and realism powered by ProPLAY across MyCAREER, MyTEAM, and MyNBA.",
		Platform: "Xbox", Region: "EUROPE", DRM: "Xbox Live", Genre: "Sports",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2878980/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 690, BaseCents: 6999,
	},
	{
		Slug: "f1-24-xbox-global", Title: "EA SPORTS F1 24",
		Description: "Get closer to the grid like never before in the official videogame of the 2024 FIA Formula One World Championship.",
		Platform: "Xbox", Region: "GLOBAL", DRM: "Xbox Live", Genre: "Sports",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2488620/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 740, BaseCents: 6999,
	},
	{
		Slug: "it-takes-two-xbox-global", Title: "It Takes Two",
		Description: "Embark on the craziest journey of your life in this genre-bending platform adventure created purely for co-op.",
		Platform: "Xbox", Region: "GLOBAL", DRM: "Xbox Live", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1426210/library_600x900_2x.jpg", ReleaseYear: 2021, SalesCount: 1620, BaseCents: 3999,
	},
	{
		Slug: "celeste-nintendo-global", Title: "Celeste",
		Description: "Help Madeline survive her inner demons on her journey to the top of Celeste Mountain in this super-tight platformer.",
		Platform: "Nintendo", Region: "GLOBAL", DRM: "Nintendo eShop", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/504230/library_600x900_2x.jpg", ReleaseYear: 2018, SalesCount: 1180, BaseCents: 1999,
	},
	{
		Slug: "dead-cells-nintendo-europe", Title: "Dead Cells",
		Description: "A rogue-lite, metroidvania inspired action-platformer. Explore a sprawling, ever-changing castle with zero checkpoints.",
		Platform: "Nintendo", Region: "EUROPE", DRM: "Nintendo eShop", Genre: "Indie",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/588650/library_600x900_2x.jpg", ReleaseYear: 2018, SalesCount: 1310, BaseCents: 2499,
	},
	{
		Slug: "no-mans-sky-nintendo-global", Title: "No Man's Sky",
		Description: "Explore an infinite procedurally generated universe of stars, planets, trade routes, and alien mysteries.",
		Platform: "Nintendo", Region: "GLOBAL", DRM: "Nintendo eShop", Genre: "Adventure",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/275850/library_600x900_2x.jpg", ReleaseYear: 2022, SalesCount: 970, BaseCents: 4999,
	},
	{
		Slug: "steam-gift-card-20-eur-europe", Title: "Steam Gift Card 20 EUR",
		Description: "Add 20 EUR directly to your Steam Wallet in seconds. Valid for European Steam accounts.",
		Platform: "Steam", Region: "EUROPE", DRM: "Steam Key", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1172470/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 2740, BaseCents: 2000,
	},
	{
		Slug: "psn-gift-card-20-eur-europe", Title: "PlayStation Store Gift Card 20 EUR",
		Description: "Top up your European PlayStation Network wallet with 20 EUR instantly for games, DLC, and PS Plus.",
		Platform: "PlayStation", Region: "EUROPE", DRM: "PSN Key", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2050650/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 2210, BaseCents: 2000,
	},
	{
		Slug: "xbox-gift-card-25-eur-europe", Title: "Xbox Gift Card 25 EUR",
		Description: "Redeem 25 EUR on Xbox Store and Microsoft Store for games, add-ons, and Game Pass memberships.",
		Platform: "Xbox", Region: "EUROPE", DRM: "Xbox Live", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/1240440/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1880, BaseCents: 2500,
	},
	{
		Slug: "nintendo-eshop-card-25-eur-europe", Title: "Nintendo eShop Card 25 EUR",
		Description: "Instant 25 EUR Nintendo eShop digital balance code for European Nintendo Switch accounts.",
		Platform: "Nintendo", Region: "EUROPE", DRM: "Nintendo eShop", Genre: "Gift Card",
		CoverURL: "https://cdn.akamai.steamstatic.com/steam/apps/2139460/library_600x900_2x.jpg", ReleaseYear: 2024, SalesCount: 1690, BaseCents: 2500,
	},
}

var defaultHomepageBlocks = []seedBlock{
	{
		Key:       "hero_main",
		Type:      "hero_banner",
		Title:     "Featured Releases & Top Picks",
		Subtitle:  "Verified sellers, instant key delivery, best market prices",
		SortOrder: 1,
		Config: map[string]any{
			"slides": []map[string]string{
				{
					"slug":     "elden-ring-steam-global",
					"badge":    "BEST SELLER",
					"headline": "Enter the Lands Between — Instant Global Steam Key",
					"cta":      "View Offers",
				},
				{
					"slug":     "cyberpunk-2077-steam-global",
					"badge":    "HOT DEAL",
					"headline": "Wake Up, Samurai — Night City Awaits",
					"cta":      "Compare Sellers",
				},
				{
					"slug":     "baldurs-gate-3-steam-europe",
					"badge":    "TOP RATED",
					"headline": "Award-Winning RPG Adventure",
					"cta":      "Explore Key",
				},
				{
					"slug":     "helldivers-2-steam-europe",
					"badge":    "CO-OP HIT",
					"headline": "Join the Fight for Freedom Across the Galaxy",
					"cta":      "Get Key Now",
				},
			},
		},
	},
	{
		Key:       "quick_categories",
		Type:      "category_strip",
		Title:     "Quick Browse",
		Subtitle:  "Jump straight to platforms and top deals",
		SortOrder: 2,
		Config: map[string]any{
			"items": []map[string]string{
				{"key": "all", "label": "All Games", "icon": "games", "href": "/store"},
				{"key": "gift-cards", "label": "Gift Cards", "icon": "gift", "href": "/store?genre=Gift%20Card", "genre": "Gift Card"},
				{"key": "steam", "label": "Steam", "icon": "steam", "href": "/store?platform=Steam", "platform": "Steam"},
				{"key": "playstation", "label": "PlayStation", "icon": "playstation", "href": "/store?platform=PlayStation", "platform": "PlayStation"},
				{"key": "xbox", "label": "Xbox", "icon": "xbox", "href": "/store?platform=Xbox", "platform": "Xbox"},
				{"key": "nintendo", "label": "Nintendo", "icon": "nintendo", "href": "/store?platform=Nintendo", "platform": "Nintendo"},
				{"key": "pc", "label": "PC Keys", "icon": "pc", "href": "/store?platform=PC", "platform": "PC"},
				{"key": "deals", "label": "Top Deals", "icon": "deals", "href": "/store?sort=discount_desc"},
			},
		},
	},
	{
		Key:       "best_sellers",
		Type:      "best_sellers",
		Title:     "Recommended for you",
		Subtitle:  "Most popular digital keys bought by gamers right now",
		SortOrder: 3,
		Config:    map[string]any{"limit": 8},
	},
	{
		Key:       "flash_deals",
		Type:      "deals",
		Title:     "Top Deals & Big Savings",
		Subtitle:  "Lowest seller prices with instant digital key delivery",
		SortOrder: 4,
		Config:    map[string]any{"limit": 8, "min_discount_pct": 25},
	},
	{
		Key:       "gift_cards_spotlight",
		Type:      "genre_spotlight",
		Title:     "Popular Gift Cards & Top-ups",
		Subtitle:  "Instant wallet codes and subscriptions for every platform",
		SortOrder: 5,
		Config:    map[string]any{"genre": "Gift Card", "limit": 8},
	},
	{
		Key:       "steam_spotlight",
		Type:      "platform_spotlight",
		Title:     "Steam Favorites",
		Subtitle:  "Top-rated Steam keys ready for immediate activation",
		SortOrder: 6,
		Config:    map[string]any{"platform": "Steam", "limit": 8},
	},
	{
		Key:       "browse_categories",
		Type:      "categories_grid",
		Title:     "Categories",
		Subtitle:  "Explore the marketplace by genre",
		SortOrder: 7,
		Config:    map[string]any{},
	},
}

// generateKeyCode returns a deterministic, globally unique digital key code for seeded offers.
func generateKeyCode(productSlug, sellerSlug string, keyIdx int) string {
	sum := sha256.Sum256([]byte(fmt.Sprintf("%s|%s|%d", productSlug, sellerSlug, keyIdx)))
	hexStr := strings.ToUpper(hex.EncodeToString(sum[:]))
	return fmt.Sprintf("%s-%s-%s-%s", hexStr[0:4], hexStr[4:8], hexStr[8:12], hexStr[12:16])
}

// discountFactor returns realistic per-offer discount percentages so competing sellers differ in price.
func offerPriceCents(baseCents int, genre string, productIdx, sellerSlot int) int {
	if genre == "Gift Card" {
		// Gift cards carry modest discounts (3% to 9%).
		pct := 3 + (productIdx+sellerSlot*2)%7
		return (baseCents * (100 - pct)) / 100
	}
	// Games carry deeper marketplace discounts (18% to 68%).
	discounts := []int{55, 42, 31, 22}
	basePct := discounts[sellerSlot%len(discounts)]
	jitter := (productIdx * 7) % 15
	totalPct := basePct + jitter
	if totalPct > 72 {
		totalPct = 72
	}
	price := (baseCents * (100 - totalPct)) / 100
	if price < 199 {
		price = 199
	}
	return price
}

// Seed populates the database idempotently with realistic marketplace data.
func Seed(ctx context.Context, pool *pgxpool.Pool) error {
	var existingProducts int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM products`).Scan(&existingProducts); err != nil {
		return fmt.Errorf("check existing products: %w", err)
	}
	if existingProducts >= len(defaultProducts) {
		return syncHomepageBlocks(ctx, pool)
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	sellerIDs := make(map[string]string, len(defaultSellers))
	for _, s := range defaultSellers {
		var id string
		err := tx.QueryRow(ctx, `
			INSERT INTO sellers (name, slug, rating, reviews_count, verified)
			VALUES ($1, $2, $3, $4, $5)
			ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
			RETURNING id
		`, s.Name, s.Slug, s.Rating, s.ReviewsCount, s.Verified).Scan(&id)
		if err != nil {
			return fmt.Errorf("insert seller %s: %w", s.Slug, err)
		}
		sellerIDs[s.Slug] = id
	}

	for pIdx, p := range defaultProducts {
		var productID string
		err := tx.QueryRow(ctx, `
			INSERT INTO products (slug, title, description, platform, region, drm, genre, cover_url, release_year, sales_count)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
			ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
			RETURNING id
		`, p.Slug, p.Title, p.Description, p.Platform, p.Region, p.DRM, p.Genre, p.CoverURL, p.ReleaseYear, p.SalesCount).Scan(&productID)
		if err != nil {
			return fmt.Errorf("insert product %s: %w", p.Slug, err)
		}

		// Assign 3 or 4 competing seller offers per product.
		numOffers := 3 + (pIdx % 2)
		if numOffers > len(defaultSellers) {
			numOffers = len(defaultSellers)
		}

		for slot := 0; slot < numOffers; slot++ {
			seller := defaultSellers[(pIdx+slot)%len(defaultSellers)]
			sellerID := sellerIDs[seller.Slug]
			priceCents := offerPriceCents(p.BaseCents, p.Genre, pIdx, slot)
			edition := "Standard"
			if slot == numOffers-1 && p.Genre != "Gift Card" && pIdx%3 == 0 {
				edition = "Deluxe"
				priceCents = (priceCents * 120) / 100
				if priceCents > p.BaseCents {
					priceCents = p.BaseCents
				}
			}

			var offerID string
			err := tx.QueryRow(ctx, `
				INSERT INTO offers (product_id, seller_id, price_cents, original_price_cents, currency, edition, is_active)
				VALUES ($1, $2, $3, $4, 'EUR', $5, true)
				ON CONFLICT (product_id, seller_id, edition) DO UPDATE SET is_active = EXCLUDED.is_active
				RETURNING id
			`, productID, sellerID, priceCents, p.BaseCents, edition).Scan(&offerID)
			if err != nil {
				return fmt.Errorf("insert offer for %s / %s: %w", p.Slug, seller.Slug, err)
			}

			// Seed 8 unique digital keys per offer.
			for k := 0; k < 8; k++ {
				keyCode := generateKeyCode(p.Slug, seller.Slug, k)
				if _, err := tx.Exec(ctx, `
					INSERT INTO digital_keys (offer_id, key_code, status)
					VALUES ($1, $2, 'available')
					ON CONFLICT (key_code) DO NOTHING
				`, offerID, keyCode); err != nil {
					return fmt.Errorf("insert key for %s: %w", p.Slug, err)
				}
			}
		}
	}

	for _, b := range defaultHomepageBlocks {
		cfgJSON, err := json.Marshal(b.Config)
		if err != nil {
			return fmt.Errorf("marshal block %s config: %w", b.Key, err)
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO homepage_blocks (block_key, block_type, title, subtitle, sort_order, config_json, is_active)
			VALUES ($1, $2, $3, $4, $5, $6::jsonb, true)
			ON CONFLICT (block_key) DO UPDATE SET
				block_type = EXCLUDED.block_type,
				title = EXCLUDED.title,
				subtitle = EXCLUDED.subtitle,
				sort_order = EXCLUDED.sort_order,
				config_json = EXCLUDED.config_json
		`, b.Key, b.Type, b.Title, b.Subtitle, b.SortOrder, string(cfgJSON)); err != nil {
			return fmt.Errorf("insert homepage block %s: %w", b.Key, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit seed tx: %w", err)
	}
	return nil
}

func syncHomepageBlocks(ctx context.Context, pool *pgxpool.Pool) error {
	for _, b := range defaultHomepageBlocks {
		cfgJSON, err := json.Marshal(b.Config)
		if err != nil {
			return fmt.Errorf("marshal block %s config: %w", b.Key, err)
		}
		if _, err := pool.Exec(ctx, `
			INSERT INTO homepage_blocks (block_key, block_type, title, subtitle, sort_order, config_json, is_active)
			VALUES ($1, $2, $3, $4, $5, $6::jsonb, true)
			ON CONFLICT (block_key) DO UPDATE SET
				block_type = EXCLUDED.block_type,
				title = EXCLUDED.title,
				subtitle = EXCLUDED.subtitle,
				sort_order = EXCLUDED.sort_order,
				config_json = EXCLUDED.config_json
		`, b.Key, b.Type, b.Title, b.Subtitle, b.SortOrder, string(cfgJSON)); err != nil {
			return fmt.Errorf("sync homepage block %s: %w", b.Key, err)
		}
	}
	return nil
}
