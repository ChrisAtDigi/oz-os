/**
 * The general clue bank. One entry per line: WORD|clue|clue|clue
 * Clues are our own writing. Level 1 = common words, level 2 = harder.
 */
export interface BankWord {
  word: string
  level: 1 | 2
  clues: string[]
  sa?: true
}

/** Longest clue, in characters. */
export const CLUE_MAX = 28
/** Characters per line in a clue square. */
export const CLUE_LINE = 10

/** Greedy word wrap. A single word longer than `width` is split with a hyphen. */
export function wrapClue(text: string, width = CLUE_LINE): string[] {
  const lines: string[] = []
  let line = ''
  const flush = () => {
    if (line) lines.push(line)
    line = ''
  }
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let word = raw
    while (word.length > width) {
      flush()
      lines.push(word.slice(0, width - 1) + '-')
      word = word.slice(width - 1)
    }
    if (!line) line = word
    else if (line.length + 1 + word.length <= width) line += ' ' + word
    else {
      flush()
      line = word
    }
  }
  flush()
  return lines
}

export function parseEntries(text: string, level: 1 | 2, sa?: true): BankWord[] {
  const out: BankWord[] = []
  for (const row of text.split('\n')) {
    const line = row.trim()
    if (!line) continue
    const [word, ...clues] = line.split('|')
    out.push(sa ? { word, level, clues, sa } : { word, level, clues })
  }
  return out
}

const LEVEL_1 = `
AH|Sigh of relief
AM|I ___, you are
AN|A, before a vowel
AS|Like
AT|___ home, not out
BE|Exist
BY|Next to
DO|Carry out
GO|Leave
HE|That man
HI|Hello
IF|Supposing
IN|Not out
IS|Equals
IT|Chaser in tag
MA|Mum, for short
ME|Myself
MY|Belonging to me
NO|Opposite of yes
OF|Made from
OH|Cry of surprise
ON|Not off
OR|Either's partner
OW|Cry of pain
OX|Yoked farm beast
PA|Dad, informally
SO|Very
TO|In the direction of
UP|Not down
US|You and me
WE|You and I
ACE|Top card|Winning serve
ACT|Perform on stage|Part of a play
ADD|Sum up|Plus
AGE|Years lived
AIM|Point at a target
AIR|What we breathe
ALL|Every one
AMP|Guitar booster
ANT|Tiny colony worker
APE|Large primate
ARC|Curved line|Part of a circle
ARM|Limb with an elbow
ART|Painting or drawing
ASH|Fire leftover|Tree with keys
BAG|Carry-all
BAT|Cave flyer|Cricket tool
BED|Place to sleep
BEE|Honey maker
BIG|Not small
BIN|Rubbish holder
BIT|Small piece
BOX|Cardboard container
BOY|Young lad
BUS|Big road transport
BUD|Flower in waiting
BUG|Creepy-crawly
BUN|Round bread roll
CAB|Taxi
CAN|Tin
CAP|Baseball hat
CAR|Road vehicle
CAT|Feline pet
COW|Milk giver
CRY|Shed tears
CUB|Young bear
CUP|Tea holder
CUT|Snip
DAD|Father
DAY|Sunrise to sunset
DEN|Fox's home
DIG|Make a hole
DIM|Not bright
DIP|Quick swim|Sauce for chips
DOG|Barking pet
DOT|Tiny spot
DRY|Not wet
DUE|Expected to arrive
EAR|Side-of-head organ
EAT|Have a meal
EEL|Slippery fish
EGG|Breakfast item
END|Finish
ERA|Period of history
EVE|Night before
EYE|Seeing organ
FAN|Cooler of the air
FAR|Not near
FAT|Not thin
FEW|Not many
FIG|Sweet fruit
FIT|Healthy
FIX|Repair
FLY|Buzzing pest
FOG|Thick mist
FOX|Sly red animal
FUN|Enjoyment
GAP|Space between
GAS|Not solid or liquid
GEM|Precious stone
GET|Receive
GUM|Chewy treat
GYM|Place to work out
HAM|Pig meat
HAT|Head cover
HEN|Egg layer
HER|Not him
HID|Went out of sight
HIM|Not her
HIP|Body joint
HIT|Strike
HOP|Bunny move
HOT|Very warm
HUG|Warm embrace
HUT|Small shack
ICE|Frozen water
ILL|Unwell
INK|Pen fluid
INN|Small hotel
IVY|Climbing plant
JAM|Toast spread
JAR|Glass container
JAW|Chin's neighbour
JET|Fast plane
JOB|Work
JOG|Slow run
JOY|Great happiness
KEY|Lock opener
KID|Young goat
KIN|Family
LAB|Science room
LAP|One circuit
LAW|Rule
LAY|Put down
LEG|Walking limb
LET|Allow
LID|Pot topper
LIE|Not the truth
LIP|Mouth edge
LOG|Chopped tree
LOT|Plenty
LOW|Not high
MAD|Crazy
MAN|Adult male
MAP|Guide to places
MAT|Floor covering
MAY|Fifth month
MIX|Stir together
MOP|Floor cleaner
MUD|Wet dirt
MUG|Big cup
NAP|Short sleep
NET|Fishing tool
NEW|Not old
NIL|Zero
NOD|Head bob for yes
NOT|Negative word
NOW|At this moment
NUT|Squirrel snack
OAK|Acorn tree
OAR|Rowing tool
OAT|Porridge grain
ODD|Not even
OIL|Slippery liquid
OLD|Not young
ONE|Single
OUR|Belonging to us
OUT|Not in
OWE|Be in debt
PAD|Notebook
PAN|Frying vessel
PAW|Dog's foot
PAY|Wages
PEA|Green pod seed
PEG|Washing line clip
PEN|Writing tool
PET|Household animal
PIE|Pastry dish
PIG|Oinking farm animal
PIN|Sharp fastener
PIT|Deep hole
POT|Cooking vessel
POP|Fizzy drink or sound
PUP|Young dog
RAG|Cleaning cloth
RAM|Male sheep
RAN|Sprinted
RAT|Rodent with long tail
RAY|Beam of light
RED|Colour of a tomato
RIB|Chest bone
RID|Free of
RIM|Edge of a cup
RIP|Tear
ROD|Fishing pole
ROW|Line of seats
RUB|Massage
RUG|Floor mat
RUN|Move fast
SAD|Unhappy
SAW|Wood cutter
SAY|Speak
SEA|Salt water
SET|Put in place
SEW|Stitch
SHY|Bashful
SIP|Small drink
SIR|Polite address
SIT|Take a seat
SIX|Half a dozen
SKI|Snow glider
SKY|Where clouds float
SOB|Cry loudly
SON|Boy child
SPY|Secret agent
SUB|Sandwich or boat
SUM|Total
SUN|Our daytime star
TAB|Drink bill
TAG|Name label
TAP|Water outlet
TAR|Road surface goo
TEA|Hot brew
TEN|Two fives
THE|Common article
TIE|Neck wear
TIN|Metal can
TIP|Extra for a waiter
TOE|Foot digit
TON|Heavy weight
TOO|Also
TOP|Spinning toy
TOY|Plaything
TRY|Attempt
TUB|Bath
TUG|Pull
USE|Employ
VAN|Delivery vehicle
VET|Animal doctor
VIA|By way of
WAR|Armed conflict
WAS|Used to be
WAX|Candle material
WAY|Route
WEB|Spider's trap
WED|Marry
WET|Soaked
WIG|Fake hair
WIN|Come first
WOK|Stir-fry pan
WON|Came first
YAK|Shaggy mountain ox
YAM|Sweet root veg
YES|Opposite of no
YET|Up to now
YOU|The person addressed
ZAP|Hit with a blast
ZIP|Fastener on a coat
ZOO|Animal park
AREA|Region|Size of a space
ARMY|Soldiers
AUNT|Parent's sister
AWAY|Not here
BABY|Tiny tot
BACK|Rear
BAKE|Cook in an oven
BALL|Round toy
BAND|Group of musicians
BANK|Where money is kept
BARK|Dog's sound|Tree covering
BARN|Farm building
BASE|Bottom
BATH|Tub soak
BEAK|Bird's mouth
BEAM|Ray of light
BEAN|Runner ___
BEAR|Honey eater
BEAT|Drum's pulse
BELL|Ringing object
BELT|Trouser holder
BEND|Curve
BEST|Better than all
BIKE|Two-wheeler
BILL|Restaurant check
BIRD|Feathered flyer
BITE|Chomp
BLOW|Puff
BLUE|Sky colour
BOAT|Sails on water
BODY|Torso and limbs
BOIL|Heat to bubbling
BOLD|Brave
BOLT|Door fastener
BONE|Skeleton piece
BOOK|Read this
BOOM|Loud bang
BOWL|Cereal dish
BRAG|Boast
BRIM|Hat edge
BULB|Lamp part
BUMP|Small lump
BUSY|Not idle
CAFE|Coffee spot
CAGE|Bird's prison
CALF|Young cow
CALM|Peaceful
CAMP|Tents in the woods
CARD|Birthday greeting
CARE|Look after
CART|Shopping trolley
CASE|Court matter
CASH|Notes and coins
CAST|Play's actors
CAVE|Bat's home
CHAT|Friendly talk
CHEF|Kitchen boss
CHIN|Below the mouth
CHIP|Fried potato strip
CITY|Large town
CLAM|Shellfish
CLAP|Applaud
CLAW|Cat's hook
CLAY|Potter's material
CLIP|Paper fastener
CLUB|Society or bat
COAL|Black fuel
COAT|Winter wear
CODE|Secret writing
COIN|Piece of change
COLD|Chilly
COOK|Prepare food
COOL|Chilly or trendy
CORN|Cob veg
COST|Price
CRAB|Sideways walker
CREW|Ship's team
CROP|Farmer's harvest
CUBE|Six-sided block
CURL|Hair twist
CUTE|Adorable
DAMP|Slightly wet
DARE|Challenge
DARK|Without light
DASH|Sprint
DATA|Facts and figures
DATE|Calendar day
DAWN|Sunrise
DEAL|Bargain
DEAR|Loved
DECK|Ship's floor
DEEP|Far down
DEER|Antlered animal
DESK|School table
DIAL|Clock face
DICE|Board game cubes
DIET|Eating plan
DINE|Have supper
DIRT|Soil
DISH|Plate
DIVE|Plunge
DOLL|Child's toy figure
DOME|Round roof
DONE|Finished
DOOR|Entry
DOVE|Peace bird
DOWN|Not up
DRAW|Sketch
DREW|Sketched
DRIP|Falling drop
DROP|Let fall
DRUM|Beaten instrument
DUNE|Sand hill
DUST|Dry fine dirt
EACH|Every one
EARN|Make money
EASE|Comfort
EAST|Sunrise direction
EASY|Simple
EDGE|Rim
ELSE|Otherwise
EVEN|Not odd
EVER|At any time
EXIT|Way out
FACE|Front of the head
FACT|Truth
FADE|Lose colour
FAIL|Not pass
FAIR|Just
FALL|Autumn
FARM|Where crops grow
FAST|Quick
FATE|Destiny
FEAR|Fright
FEED|Give food
FEEL|Touch
FEET|Pair of soles
FELT|Soft fabric
FERN|Leafy green plant
FILE|Folder item
FILL|Make full
FILM|Movie
FIND|Discover
FINE|Okay
FIRE|Flames
FIRM|Solid
FIST|Clenched hand
FLAG|Banner
FLAT|Level
FLEA|Jumping pest
FLEW|Took to the air
FLIP|Turn over
FLOW|Run like a river
FOAM|Bubbly froth
FOLD|Crease
FOLK|People
FOOD|What we eat
FOOT|Part of a leg
FORK|Dining utensil
FORM|Shape
FORT|Castle-like base
FREE|No cost
FROG|Pond jumper
FUEL|Petrol
FULL|Not empty
GAME|Play
GATE|Garden entrance
GAZE|Stare
GIFT|Present
GIRL|Young lass
GLAD|Happy
GLOW|Shine softly
GLUE|Sticky stuff
GOAL|Score in football
GOAT|Billy or nanny
GOLD|Yellow metal
GOLF|Game with holes
GOOD|Not bad
GRAB|Snatch
GRIN|Big smile
GRIP|Hold tight
GROW|Get bigger
GULL|Seaside bird
GUST|Burst of wind
HAIR|Locks
HALF|Fifty percent
HALL|Corridor
HAND|Part of the arm
HANG|Dangle
HARD|Not soft
HARE|Fast long-eared runner
HATE|Strongly dislike
HEAD|Top of the body
HEAL|Get better
HEAP|Pile
HEAR|Listen
HEAT|Warmth
HEEL|Back of the foot
HELP|Aid
HERB|Basil or mint
HERD|Cattle group
HERO|Brave rescuer
HIDE|Conceal
HIGH|Tall
HIKE|Long walk
HILL|Small mountain
HINT|Clue
HOLD|Grasp
HOLE|Gap in the ground
HOME|Where you live
HOOD|Coat's head cover
HOOK|Fishing item
HOPE|Wish
HORN|Car honker
HOSE|Garden water pipe
HOST|Party giver
HOUR|Sixty minutes
HUGE|Enormous
HUNT|Search
HURT|Pain
HUSH|Be quiet
IDEA|Bright thought
INCH|Small measure
INTO|Entering
IRON|Press clothes
ISLE|Small island
ITEM|Single thing
JAZZ|Music style
JOKE|Funny tale
JUMP|Leap
JUNE|Sixth month
JUNK|Rubbish
KEEN|Eager
KEEP|Hold on to
KICK|Boot a ball
KIND|Caring
KING|Royal man
KISS|Peck
KNEE|Leg joint
KNOT|Tied rope
KNOW|Be aware
LACE|Shoe tie
LACK|Be without
LAKE|Inland water
LAMB|Young sheep
LAMP|Light on a desk
LAND|Not sea
LANE|Narrow road
LAST|Final
LATE|Not on time
LAWN|Mowed grass
LAZY|Not keen to work
LEAD|Go first
LEAF|Tree's green blade
LEAK|Drip out
LEAN|Not fat
LEAP|Jump
LEFT|Not right
LEND|Loan
LESS|Not as much
LIFE|Being alive
LIFT|Raise
LIKE|Enjoy
LIME|Green citrus
LINE|Queue
LINK|Chain piece
LION|Big cat with a mane
LIST|Shopping note
LOAD|Cargo
LOAF|Bread block
LOAN|Borrowed money
LOCK|Key's partner
LONG|Lengthy
LOOK|See
LOOP|Circle of string
LOSE|Not win
LOST|Misplaced
LOUD|Noisy
LOVE|Deep affection
LUCK|Good fortune
LUNG|Breathing organ
MAIL|Post
MAIN|Chief
MAKE|Build
MALE|He, not she
MALL|Shopping centre
MANY|A lot
MARK|Score on a test
MASK|Face cover
MASS|Heap or bulk
MEAL|Lunch or supper
MEAN|Unkind
MEAT|Steak
MEET|Come together
MELT|Turn to liquid
MENU|List of dishes
MESS|Untidy state
MILD|Gentle
MILE|Distance unit
MILK|Cow drink
MILL|Flour factory
MIND|Brain
MINE|Not yours
MINT|Fresh-breath sweet
MISS|Fail to hit
MIST|Light fog
MOAN|Groan
MOLE|Burrowing digger
MOOD|Feeling
MORE|Extra
MOSS|Green velvet on rocks
MOST|Greatest amount
MOTH|Night butterfly
MOVE|Shift
MUCH|A great deal
MUST|Have to
MYTH|Ancient tale
NAIL|Hammer target
NAME|What you're called
NEAR|Close
NECK|Head's support
NEED|Require
NEST|Bird's home
NEWS|Latest reports
NEXT|Following
NICE|Pleasant
NINE|One less than ten
NOON|Midday
NOSE|Smelling organ
NOTE|Short message
OBEY|Follow orders
OPEN|Not shut
OVAL|Egg shape
OVEN|Baking appliance
OVER|Above
PACE|Speed
PACK|Bundle
PAGE|Book sheet
PAID|Settled up
PAIN|Ache
PAIR|Two of a kind
PALE|Light in colour
PALM|Hand's inside
PARK|Playground place
PART|Piece
PASS|Go by
PAST|Before now
PATH|Trail
PEAK|Mountain top
PEAR|Fruit with a stalk
PEEL|Fruit skin
PEST|Nuisance
PICK|Choose
PIER|Seaside walkway
PILE|Heap
PILL|Tablet
PINE|Evergreen tree
PINK|Pale red
PIPE|Water carrier
PLAN|Scheme
PLAY|Have fun
PLOT|Story line
PLUG|Socket partner
PLUM|Purple fruit
PLUS|Added to
POEM|Verse
POLE|Long rod
POLL|Vote
POND|Duck's pool
PONY|Small horse
POOL|Swimming spot
POOR|Not rich
PORT|Harbour
POST|Mail
POUR|Tip out liquid
PRAY|Talk to the heavens
PULL|Tug
PUMP|Inflate tyres
PURE|Clean
PUSH|Shove
QUIT|Give up
QUIZ|Test of knowledge
RACE|Speed contest
RACK|Shelf
RAFT|Simple boat
RAGE|Fury
RAIL|Train track
RAIN|Wet weather
RAMP|Sloping path
RARE|Seldom seen
RATE|Speed or price
READ|Look at a book
REAL|Genuine
REAR|Back
REED|Marsh plant
REST|Relax
RICE|Paddy grain
RICH|Wealthy
RIDE|Go on a horse
RING|Wedding band
RISE|Go up
RISK|Danger
ROAD|Route for cars
ROAR|Lion's call
ROCK|Stone
ROLE|Part in a play
ROLL|Tumble
ROOF|House top
ROOM|Space in a house
ROOT|Underground plant part
ROPE|Thick cord
ROSE|Thorny bloom
RULE|Law
RUSH|Hurry
RUST|Orange-brown iron coat
SACK|Big bag
SAFE|Secure
SAIL|Boat canvas
SALT|Seasoning
SAME|Identical
SAND|Beach grains
SAVE|Rescue
SEAL|Flippered swimmer
SEAT|Chair
SEED|Plant starter
SEEK|Look for
SEEM|Appear
SELL|Offer for money
SEND|Dispatch
SHED|Garden hut
SHIP|Big boat
SHOE|Foot cover
SHOP|Store
SHOT|Attempt
SHOW|Display
SICK|Ill
SIDE|Edge
SIGH|Breath of relief
SIGN|Notice
SILK|Smooth fabric
SING|Perform a song
SINK|Go under
SIZE|How big
SKIN|Body cover
SKIP|Hop and jump
SLAM|Bang shut
SLED|Snow ride
SLIM|Thin
SLIP|Slide by accident
SLOW|Not fast
SNAP|Break with a crack
SNOW|White flakes
SOAK|Drench
SOAP|Wash bar
SOFA|Couch
SOFT|Not hard
SOIL|Earth
SOLD|Opposite of bought
SOME|A few
SONG|Tune with words
SOON|Before long
SORE|Painful
SORT|Kind
SOUP|Hot starter
SOUR|Like a lemon
SPIN|Whirl
SPOT|Dot
STAR|Twinkler
STAY|Remain
STEM|Flower's stalk
STEP|Stair
STIR|Mix with a spoon
STOP|Halt
SUCH|Of that kind
SUIT|Jacket and trousers
SURE|Certain
SWAN|Graceful white bird
SWIM|Move in water
TAIL|Dog's wagger
TAKE|Grab
TALE|Story
TALK|Chat
TALL|Not short
TANK|Fish container
TAPE|Sticky strip
TASK|Job to do
TEAM|Squad
TEAR|Rip
TELL|Say
TENT|Camper's shelter
TERM|School period
TEST|Exam
TEXT|Words on a page
THAN|Compared to
THAT|Not this
THEM|Those people
THEN|Next
THEY|Pronoun for a group
THIN|Slender
THIS|Not that
TICK|Check mark
TIDE|Sea's rise and fall
TIDY|Neat
TIED|Knotted
TILE|Floor square
TIME|What a clock shows
TINY|Very small
TOAD|Warty pond dweller
TOLD|Said
TOLL|Road charge
TOMB|Burial place
TONE|Sound quality
TOOK|Grabbed
TOOL|Hammer or saw
TOPS|Best
TORN|Ripped
TOUR|Sightseeing trip
TOWN|Small city
TRAY|Serving platter
TREE|Leafy tall plant
TRIM|Cut neatly
TRIP|Journey
TRUE|Not false
TUBE|Long pipe
TUNE|Melody
TURN|Rotate
TWIN|One of two alike
TYPE|Tap keys
UGLY|Not pretty
UNDO|Reverse
UNIT|Single item
UPON|On
USED|Not new
USER|One who uses
VASE|Flower holder
VAST|Huge
VERY|Extremely
VIEW|Scene
VINE|Grape plant
VOTE|Cast a ballot
WAGE|Pay
WAIT|Stay put
WAKE|Rise from sleep
WALK|Stroll
WALL|Brick barrier
WAND|Magic stick
WANT|Desire
WARM|Not cool
WARN|Alert
WASH|Clean with water
WASP|Stinging striped insect
WAVE|Greet with a hand
WEAK|Not strong
WEAR|Have on
WEED|Garden nuisance
WEEK|Seven days
WELL|Water source
WENT|Departed
WEST|Sunset direction
WHAT|Question word
WHEN|Question word about time
WIDE|Broad
WIFE|Married woman
WILD|Untamed
WILL|Shall
WIND|Moving air
WING|Bird's flapper
WIRE|Metal thread
WISE|Sensible
WISH|Birthday candle hope
WITH|Alongside
WOLF|Howler
WOOD|Timber
WOOL|Sheep's coat
WORD|Unit of language
WORE|Had on
WORK|Job
WORM|Garden wriggler
WRAP|Cover with paper
YARD|Garden
YARN|Knitting thread
YAWN|Sleepy mouth opening
YEAR|Twelve months
YELL|Shout
YOGA|Stretching exercise
YOUR|Belonging to you
ZERO|Nothing
ZONE|Area
ZOOM|Whoosh by
ABOUT|Roughly
ABOVE|Overhead
ADULT|Grown-up
AFTER|Following
AGAIN|Once more
AHEAD|In front
ALARM|Wake-up buzzer
ALIVE|Not dead
ALONE|By oneself
ANGRY|Cross
ANKLE|Foot joint
APRON|Cook's cover-up
ARROW|Bow's missile
BACON|Breakfast rasher
BADGE|Pinned emblem
BAKER|Bread maker
BEACH|Sandy shore
BEARD|Whiskers on a chin
BEGIN|Start
BELOW|Underneath
BENCH|Park seat
BLACK|Night's colour
BLAME|Hold responsible
BLANK|Empty
BLAZE|Big fire
BLOCK|Building cube
BOARD|Plank
BOAST|Brag
BRAIN|Thinking organ
BRAVE|Fearless
BREAD|Loaf
BREAK|Smash
BRICK|Wall building block
BRIDE|Wedding woman
BRIEF|Short
BRING|Carry here
BROOM|Sweeper
BROWN|Chocolate colour
BRUSH|Hair tidier
BUILD|Construct
BUNCH|Cluster
CABIN|Log house
CABLE|Thick wire
CANDY|Sweet treat
CARRY|Haul
CATCH|Grab a ball
CHAIR|Seat with a back
CHALK|Blackboard writer
CHARM|Appeal
CHASE|Run after
CHEAP|Low in price
CHECK|Examine
CHEEK|Part of the face
CHEST|Treasure box
CHICK|Baby hen
CHIEF|Leader
CHILD|Young person
CLEAN|Not dirty
CLEAR|Transparent
CLIMB|Go up a ladder
CLOUD|Sky puff
CLOWN|Circus joker
COACH|Team trainer
COAST|Seaside edge
COUCH|Sofa
COUNT|Say numbers
COVER|Lid
CRACK|Split
CRAFT|Handmade art
CRASH|Collide
CREAM|Whipped topping
CREEK|Small stream
CROSS|Angry
CROWD|Big gathering
CURVE|Bend
DAILY|Every day
DAIRY|Milk farm
DAISY|White-petalled flower
DANCE|Move to music
DEPTH|How deep
DIARY|Daily journal
DIRTY|Not clean
DOUGH|Bread before baking
DRAIN|Sink outlet
DRAMA|Stage play
DREAM|Night vision
DRESS|Frock
DRINK|Sip
DRIVE|Steer a car
EAGLE|Soaring bird of prey
EARLY|Not late
EARTH|Our planet
EIGHT|Number after seven
ENJOY|Like
ENTER|Come in
EQUAL|Same
EVENT|Happening
EXTRA|More
FAINT|Pass out
FAIRY|Winged magic being
FEAST|Big meal
FENCE|Garden boundary
FIELD|Open grass
FIGHT|Scrap
FINAL|Last
FLAME|Fire's tongue
FLASH|Quick light
FLOAT|Bob on water
FLOOD|Overflow
FLOOR|Ground inside
FLOUR|Cake ingredient
FOCUS|Concentrate
FRESH|New
FRIED|Cooked in oil
FRONT|Not back
FROST|Icy coating
FRUIT|Orange or pear
FUNNY|Amusing
GHOST|Spooky spirit
GIANT|Very big
GLASS|Window material
GLOVE|Hand warmer
GRAPE|Vine fruit
GRASS|Lawn blades
GREAT|Terrific
GREEN|Colour of grass
GREET|Say hello
GROUP|Gathering
GUARD|Protector
GUESS|Estimate
GUEST|Visitor
GUIDE|Show the way
HAPPY|Joyful
HEART|Pumping organ
HEAVY|Hard to lift
HONEY|Bee product
HORSE|Galloping animal
HOTEL|Place to stay
HUMAN|Person
JELLY|Wobbly dessert
JEWEL|Gem
JUICE|Orange drink
KNIFE|Cutting tool
LARGE|Big
LAUGH|Giggle
LAYER|Level
LEARN|Study
LEMON|Sour yellow fruit
LEVEL|Flat
LIGHT|Lamp's output
LUNCH|Midday meal
MAGIC|Wizard's art
MAJOR|Important
MANGO|Tropical fruit
MARCH|Walk in step
MATCH|Strike for a flame
MAYBE|Perhaps
MEDAL|Prize on a ribbon
MELON|Big juicy fruit
MIGHT|Strength
MONEY|Cash
MONTH|Four weeks or so
MOUSE|Cheese-loving rodent
MOUTH|Eating hole
MOVIE|Film
MUSIC|Notes in harmony
NERVE|Feeling carrier
NEVER|Not ever
NIGHT|Dark time
NOISE|Racket
NORTH|Compass point
NURSE|Hospital carer
OCEAN|Huge sea
OFFER|Propose
OFTEN|Frequently
OLIVE|Green or black fruit
ONION|Tear-causing veg
ORANGE|Citrus fruit
OTHER|Different
OUTER|Outside
PAINT|Colour for walls
PANDA|Black and white bear
PAPER|Writing sheet
PARTY|Celebration
PASTA|Spaghetti or penne
PEACE|Calm
PEACH|Fuzzy fruit
PEARL|Oyster gem
PHONE|Handheld caller
PHOTO|Camera shot
PIANO|Keyed instrument
PILOT|Plane flyer
PLACE|Spot
PLAIN|Simple
PLANE|Aircraft
PLANT|Green grower
POINT|Sharp tip
POWER|Plug supply
PRICE|Cost
PRIDE|Lion group
PRIZE|Reward
PUPIL|Student
QUEEN|Royal woman
QUICK|Fast
QUIET|Silent
RADIO|Broadcast receiver
RAISE|Lift
RANCH|Cattle farm
RAPID|Speedy
REACH|Stretch to
READY|Prepared
RIVER|Flowing water
ROBIN|Bird with red chest
ROUND|Circular
ROUTE|Way
ROYAL|Of a king
SALAD|Lettuce dish
SAUCE|Pasta topping
SCARF|Neck warmer
SCENE|View
SCOUT|Look ahead
SHAPE|Circle or square
SHARE|Divide up
SHARK|Toothy ocean swimmer
SHEEP|Woolly grazer
SHEET|Bed cover
SHELF|Book holder
SHELL|Snail's house
SHINE|Gleam
SHIRT|Top with buttons
SHORE|Beach
SHORT|Not tall
SHOUT|Yell
SIGHT|Vision
SKIRT|Waist-down garment
SLEEP|Rest at night
SLICE|Piece of bread
SMALL|Tiny
SMART|Clever
SMILE|Happy face
SMOKE|Fire's grey cloud
SNAKE|Slithering reptile
SOLID|Firm
SOUND|Noise
SOUTH|Opposite of north
SPACE|Final frontier
SPARE|Extra
SPEAK|Talk
SPEED|Pace
SPELL|Wizard's words
SPEND|Pay out
SPICE|Pepper or cumin
SPOON|Soup tool
SPORT|Football, say
STAGE|Theatre platform
STAIR|Step
STAMP|Letter sticker
STAND|Rise
START|Begin
STATE|Say
STEAM|Kettle vapour
STEEL|Strong metal
STICK|Twig
STONE|Pebble
STORE|Shop
STORM|Thunder and lightning
STORY|Tale
STOVE|Cooker
STRAW|Drinking tube
STUDY|Learn
STUFF|Things
SUGAR|Sweetener
SUPER|Great
SWEET|Sugary
SWING|Playground seat
TABLE|Dining furniture
TASTE|Flavour
TEACH|Instruct
TEETH|Biting set
THANK|Show gratitude
THEIR|Belonging to them
THERE|Not here
THING|Object
THINK|Ponder
THREE|One more than two
THROW|Toss
THUMB|Short digit
TIGER|Striped big cat
TIRED|Sleepy
TITLE|Book's name
TOAST|Browned bread
TODAY|This day
TOOTH|Dentist's concern
TOPIC|Subject
TOTAL|Sum
TOUCH|Feel
TOWEL|Dry-off cloth
TOWER|Tall building
TRACK|Trail
TRADE|Swap
TRAIN|Locomotive
TREAT|Special goodie
TRIBE|Group of people
TRICK|Magician's illusion
TRUCK|Big lorry
TRUST|Believe in
TRUTH|Fact
TWICE|Two times
UNCLE|Parent's brother
UNDER|Below
UNION|Joining
UNTIL|Up to
UPPER|Higher
USUAL|Normal
VALUE|Worth
VIDEO|Moving pictures
VISIT|Pop in
VOICE|Singing sound
WAGON|Cart
WASTE|Rubbish
WATCH|Wrist timepiece
WATER|Tap liquid
WHALE|Giant sea mammal
WHEAT|Bread grain
WHEEL|Car circle
WHERE|Question about place
WHICH|Question word
WHITE|Snow colour
WHOLE|Complete
WHOSE|Belonging to whom
WOMAN|Adult female
WORLD|Globe
WORRY|Fret
WRITE|Pen's job
WRONG|Incorrect
YOUNG|Not old
YOUTH|Early life
ZEBRA|Striped horse-like animal
`

const LEVEL_2 = `
ALIBI|Excuse for being elsewhere
ANVIL|Blacksmith's block
AROMA|Pleasant smell
ATLAS|Book of maps
AVOID|Steer clear of
AWAKE|Not sleeping
BADGER|Black and white burrower
BANJO|Twangy instrument
BEAVER|Dam builder
BISON|Shaggy plains grazer
BREEZE|Light wind
BUCKET|Pail
BUTTON|Shirt fastener
CAMEL|Desert hump bearer
CANAL|Man-made waterway
CANOE|Paddled boat
CARGO|Ship's load
CEDAR|Fragrant tree
CHIMNEY|Smoke outlet
CIRCUS|Big top show
COBRA|Hooded snake
COMET|Icy sky visitor
CORAL|Reef builder
COTTON|Soft plant fibre
CRATER|Bowl on the moon
DELTA|River mouth
DOLPHIN|Clever ocean leaper
DONKEY|Braying animal
DRAGON|Fiery beast of myth
EMBER|Glowing coal
FALCON|Swift hunting bird
FERRY|Boat across a river
FIDDLE|Violin
FLUTE|Wind instrument
FOREST|Many trees
FOSSIL|Ancient stone imprint
FUDGE|Soft sweet
GALAXY|Star cluster
GARDEN|Flower patch
GECKO|Wall-climbing lizard
GINGER|Spicy root
GLACIER|River of ice
GOBLIN|Mean fairytale creature
HAMMER|Nail banger
HARBOUR|Ship shelter
HELMET|Cyclist's head guard
HERON|Long-legged wader
HOCKEY|Game with sticks
IGLOO|Ice home
INSECT|Six-legged creature
ISLAND|Land in water
JACKAL|Wild dog scavenger
JIGSAW|Puzzle of pieces
JUNGLE|Dense rainforest
KERNEL|Seed in a nutshell
KETTLE|Tea boiler
KOALA|Eucalyptus muncher
LADDER|Rungs to climb
LAGOON|Shallow sea pool
LANTERN|Portable lamp
LEMUR|Madagascan primate
LIZARD|Scaly sunbather
LLAMA|Spitting pack animal
LOCUST|Swarming grasshopper
LOTION|Skin cream
MAGNET|Iron attractor
MAPLE|Syrup tree
MARBLE|Glass toy ball
MEADOW|Grassy field
MIRROR|Reflecting glass
MONKEY|Banana lover
MOTOR|Engine
MUFFIN|Small cake
NAPKIN|Mealtime wipe
NEEDLE|Sewing point
NOODLE|Soup strand
OASIS|Desert water spot
OCTOPUS|Swimmer with 8 arms
ORBIT|Planet's path
OTTER|Playful river swimmer
PADDLE|Canoe oar
PARROT|Talking bird
PEBBLE|Small stone
PELICAN|Bird with a big bill
PEPPER|Spicy seasoning
PILLOW|Head rest
PLANET|Mars or Venus
POCKET|Pants pouch
POLAR|Of the icy ends of Earth
PUPPET|String toy
PUZZLE|Brain teaser
QUILT|Patchwork blanket
RABBIT|Carrot nibbler
RACKET|Tennis bat
RAVEN|Large black bird
RIDDLE|Tricky question
SADDLE|Horse seat
SAILOR|Ship's crewman
SALMON|Pink-hued fish
SCHOOL|Place to learn
SEAHORSE|Tiny upright swimmer
SHADOW|Dark shape from the sun
SHRIMP|Small pink shellfish
SIGNAL|Warning light
SPIDER|Web spinner
SPRING|Season of blooms
SQUARE|Four equal sides
SQUID|Inky sea creature
STRIPE|Zebra marking
SUMMER|Hot season
SUNSET|Evening glow
TALENT|Natural gift
TIMBER|Wood for building
TOMATO|Red salad fruit
TOUCAN|Big-billed tropical bird
TUNNEL|Underground passage
TURKEY|Big roast bird
TURTLE|Shelled swimmer
UNITY|Being as one
VALLEY|Low land between hills
VELVET|Soft rich fabric
VIOLIN|Bowed instrument
VOLCANO|Lava spouter
WALRUS|Tusked sea giant
WINTER|Cold season
WIZARD|Spell caster
WOMBAT|Burrowing marsupial
YELLOW|Banana colour
ZIPPER|Jacket closer
`

export const GENERAL: BankWord[] = [...parseEntries(LEVEL_1, 1), ...parseEntries(LEVEL_2, 2)]
