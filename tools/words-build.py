# Словари «5 букв» и «Виселицы» для английского и испанского: public/words-en.js, public/words-es.js.
# Допустимые слова (что можно ввести в «5 буквах») — развёрнутые словари Hunspell (основа + правила окончаний):
#   en_US — список Кевина Аткинсона (SCOWL/Aspell, LGPL) с файлом аффиксов Ispell (BSD);
#   es_ES — RLA-ES (тройная лицензия GPLv3 / LGPLv3 / MPL 1.1).
# Загадываемые слова (ответы «5 букв», слова «Виселицы») — короткие списки частых существительных ниже, каждое
# обязано быть в допустимых. В испанском ударения снимаются (á→a, ü→u), ñ остаётся — как в испанских играх со словами.
# Запуск из collection:  python3 tools/words-build.py  (путь к словарям — HUNSPELL ниже или переменная окружения)
import os, re, sys, json, unicodedata, pathlib

HUNSPELL = os.environ.get('HUNSPELL', '/Applications/Adobe Photoshop 2025/Adobe Photoshop 2025.app/Contents/MacOS/Linguistics/Providers/Plugins2/AdobeHunspellPlugin.bundle/Contents/SharedSupport/Dictionaries')
ROOT = pathlib.Path(__file__).resolve().parent.parent

def expand(lang):
    aff = open(f'{HUNSPELL}/{lang}/{lang}.aff', encoding='latin-1').read().split('\n')
    rules = {}          # флаг → (вид, cross, [(strip, add, cond_re)])
    skipflags = set()
    i = 0
    while i < len(aff):
        p = aff[i].split()
        if p and p[0] in ('NOSUGGEST', 'ONLYINCOMPOUND', 'FORBIDDENWORD', 'NEEDAFFIX') and len(p) > 1 and p[0] != 'NEEDAFFIX':
            skipflags.add(p[1])
        if p and p[0] in ('SFX', 'PFX') and len(p) == 4 and p[3].isdigit():
            kind, flag, cross, n = p[0], p[1], p[2] == 'Y', int(p[3])
            lst = []
            for j in range(n):
                q = aff[i + 1 + j].split()
                strip = '' if q[2] == '0' else q[2]
                add = q[3].split('/')[0]
                add = '' if add == '0' else add
                cond = q[4] if len(q) > 4 else '.'
                cre = re.compile(('^' + cond) if kind == 'PFX' else (cond + '$')) if cond != '.' else None
                lst.append((strip, add, cre))
            rules[flag] = (kind, cross, lst)
            i += n
        i += 1
    words = set()
    dic = open(f'{HUNSPELL}/{lang}/{lang}.dic', encoding='latin-1').read().split('\n')[1:]
    for line in dic:
        line = line.strip()
        if not line: continue
        w, _, fl = line.partition('/')
        fl = fl.split()[0] if fl else ''
        if any(f in skipflags for f in fl): continue
        forms = {w}
        sfx = []
        for f in fl:
            r = rules.get(f)
            if not r or r[0] != 'SFX': continue
            for strip, add, cre in r[2]:
                if cre and not cre.search(w): continue
                if strip and not w.endswith(strip): continue
                nw = (w[:-len(strip)] if strip else w) + add
                forms.add(nw); sfx.append((nw, r[1]))
        for f in fl:
            r = rules.get(f)
            if not r or r[0] != 'PFX': continue
            for strip, add, cre in r[2]:
                for base, cross in [(w, True)] + sfx:
                    if base != w and not (cross and r[1]): continue
                    if cre and not cre.search(base): continue
                    if strip and not base.startswith(strip): continue
                    forms.add(add + (base[len(strip):] if strip else base))
        words |= forms
    return words

def deacc(w):
    w = w.replace('ñ', '\0')
    w = ''.join(c for c in unicodedata.normalize('NFD', w) if unicodedata.category(c) != 'Mn')
    return w.replace('\0', 'ñ')

def five(words, alphabet):
    ok = re.compile('^[' + alphabet + ']{5}$')
    return sorted({w for w in words if ok.match(w)})

# ---------- английский ----------
EN_ANSWERS = """
bench broom cobra heron hyena jeans quail rhino skunk sloth 
apple beach bread brick brush cabin candy chain chair chalk cheek chess chest child cloud coast coral couch crane crown
dance dream drink eagle earth fairy feast field flame flute fruit ghost giant glass globe grape grass guest heart honey
horse hotel house image jelly juice knife lemon light lunch magic metal money month mouse mouth music night ocean olive
onion opera paint panda paper party peach pearl phone piano pilot pizza place plane plant plate point queen quilt radio
river robot rough salad scarf sheep shelf shell shirt shoes skirt smile snake space spoon sport stage stamp steam stone
storm story sugar table tiger toast tooth tower train treat truck uncle voice watch water whale wheel world yacht zebra
amber angel arrow badge bagel baker basin beard berry bison blade blaze board bonus boots bowls brain brass bunny
camel canal candle cargo carol cedar chart chili cider clock clown comet cover cream crumb daisy denim diary donut
dough drama drill dryer elbow ember fable fence ferry flag flock frost gecko glove goose grain gravy grill hedge
hippo igloo index ivory jewel kayak koala ladle laser latch lemur lilac llama lodge lotus mango maple marsh medal melon
mixer moose motor mural nacho nurse otter oven owner paddle patio pedal penny perch petal pinch pupil puppy quail
raven relay rhyme rider ruler sauce scale scout seed shark sheet shore skate slope snack solar spade spice squid
stork straw sushi swing syrup tango thumb toddy tulip tunic vapor vault venue viola wagon waltz wheat wings witch yeast
""".split()
EN_W4 = """
baby barn bean belt bike bowl bulb cart chef city clam coal comb cord cork crow deer dime dish dock dusk face fern fork fuel gown hare hawk heel herb horn iron kiwi knot lamb lime lock loaf mail mole mule path pine pipe plug pony pool raft reef robe roof sail seed shed shop sled slug swan taxi tuba vest wasp wing yarn yolk
bear bell bird boat bone book cake card cave coat corn crab desk dice doll door drum duck farm fish flag frog game gate
gift goat gold hand hill home hook king kite lamp leaf lion milk moon nest note park pear rain ring road rock rose sand
ship shoe snow sock song star sun tent toad tree wave wind wolf yard bush clay coin cube dart dove frog harp jade lake
mask mint nail oven palm plum pond rope salt seal silk soap sofa soup tide tile vase vine wool worm zone
""".split()
EN_W5 = """
acorn bacon basil bench broom cobra daisy fairy ferry flute goose heron hyena jeans lemur lilac moose nurse olive pasta quail rhino scarf skunk sloth stork swing toast wheat yacht
apple beach bread brush cabin candy chair chess cloud crown dance eagle field flame fruit ghost glass grape honey horse
house juice knife lemon light magic metal mouse music night ocean onion paint panda paper peach pearl piano pilot plant
queen radio river robot salad sheep shell skirt snake spoon stamp stone storm sugar table tiger tooth tower train truck
whale wheel zebra camel comet daisy igloo koala llama mango melon otter puppy raven shark tulip wagon
""".split()
EN_W6 = """
bucket camera canyon cactus cereal coffee copper cotton crayon dinner doctor donkey engine finger garlic ginger goblet kettle locket meadow muffin needle noodle oyster pirate ribbon salmon shovel statue summer tunnel walrus zigzag bakery beaver blouse bonnet branch breeze bubble cradle desert falcon fridge hockey insect laptop letter marker office orchid palace parcel peanut pebble pigeon raisin saucer sponge stripe temple ticket toffee trophy valley velvet waffle
anchor banana basket bottle bridge butter button candle carrot castle cherry circle cookie dragon flower forest garden
guitar hammer helmet island jacket jungle kitten ladder lizard magnet marble mirror monkey orange parrot pencil pepper
pickle pillow planet pocket potato puzzle rabbit rocket saddle school shadow silver spider spring squirrel sunset
teapot tomato turtle violin wallet window winter wizard yogurt zipper
""".split()

# ---------- испанский (без ударений) ----------
ES_ANSWERS = """
arroz atlas balon barba bomba bruja bulto buzon cacao cajon calor carro causa cebra cerdo cinta clavo cobre cofre dardo dueño fauna fibra flora fondo freno gesto grava grito hacha hueso jaula letra lirio lista marco menta miedo nacar nardo nivel opera orden oruga pacto palco panal pasto pieza pinar pinza pista pizca poeta polen pollo prosa pulga punto radar rampa rango recta rifle rival roble rodeo rombo sable salto sauce siglo signo socio sonda suela surco talon tango texto tribu trufa union vagon valor verso video viola virus yogur zarza
abeja actor agua arbol arena aroma avion banco barco bebe bolsa bolso brazo broma burro cable calle cama campo canal
canto carne carta casco cielo circo clase clima coche cohete color cuero cueva dedo diente disco dulce estufa falda
fiesta flor forma fruta fuego gallo gato globo golpe gorra grano grupo guapo hielo hijo hogar hoja horno hotel huevo
idea isla jamon jarra joven juego jugo labio lapiz leche lente libro limon llave lluvia lobo lugar luna madre mango
manta mapa mesa metal miel mono monte mosca motor mundo museo nariz nieve noche nube oreja oveja padre pais pajaro
palma papel parque pasta patio pecho perro piano piedra pizza plato playa plaza pluma poema postre prado premio prisa
pueblo puerta queso radio ramo raton regla reloj risa robot ropa rueda salsa selva silla sitio sobre sopa suelo sueño
tabla tarde taza techo tecla teja tigre tienda toalla torre torta traje trigo truco tubo uva vaca valle vapor vaso
velas venta verde viaje vida vidrio vino vista volar yegua zorro barro bicho bote cabra canoa caoba cesta chico
coral corte crema cruce cuna dados dama fresa gafas ganso gorro grifo hongo jabon karma lacre lazo leon llama loro
marca mesa moneda nacho nudo nuez ostra panda pared pausa perla pinta piña plomo polvo pulpo queja rana reina remo
rubio sabor salon santo sello senda silbo solar tapa tarta tenis tinta tiza tomate trazo trono tumba turno vela
""".split()
ES_W4 = """
alga bala beso boda bola cafe capa cera cola copa dama faro foto goma gota higo kilo lupa mago moda mula nata nido nota obra olla onda peso piel pino pipa raiz remo risa ropa rubi saco sala seta soga sopa taco tapa teja tina toga vela yema yeso zona
agua aire alma arco bebe boca bota cama cara casa cine copa cuna dado dedo duna foca fila gato gema hada hilo hoja
isla jefe lago lana lata leon lima lobo loro luna malla mano mapa mesa miel mono moto nube nudo ojos oso pala pan
pato pera pez piña polo puma rana rata red reno rey rosa ruta sapo seda sofa sol taza tela tiza toro tren tubo uva
vaca vaso vela vino yate yoga zumo
""".split()
ES_W5 = """
abeja arbol arena avion barco bolsa brazo burro calle campo carne carta cielo circo coche cueva disco dulce falda
fiesta flor fruta fuego gallo globo gorra hielo horno hotel huevo jarra juego lapiz leche libro limon llave lluvia
lugar madre manta metal mosca motor mundo museo nariz nieve noche oreja oveja padre papel parque pasta patio perro
piano plato playa plaza pluma queso radio raton regla reloj robot rueda salsa selva silla sopa suelo tabla tigre
torre traje trigo zorro
""".split()
ES_W6 = """
abuela almeja anillo arroyo baston batido bebida boleto bombon cabeza cajero camino canela cartel cereza charco chispa cocina colina comida conejo cuadro cubeta cuerda cuerpo delfin dibujo dinero escoba espada fresas fuente granja grillo guante harina helado hierba jirafa ladron laguna lentes maceta maleta mantel medusa melena molino moneda naipes nevera ovillo paloma panera parche pastel patata payaso pelota pepino pijama pincel planta pomelo puerto regalo sandia semana sirena tambor teatro tejado tesoro tijera tomate torero trineo verano volcan zapato
abuelo ardilla balcon bandera barril bosque botella bufanda caballo cadena camion camisa campana canguro castillo
cebolla cereza chaqueta cohete collar conejo cuadro cuchara desierto dragon escuela espejo estrella flecha galleta
gigante guitarra helado insecto jardin juguete ladrillo lampara lechuza lobato maleta manzana mariposa martillo
montaña naranja navidad ovillo paloma pantalla pelota pepino pincel pirata planeta platano puente reloj sandia
semilla serpiente sombra sombrero tambor tesoro tomate tortuga trompeta ventana violin volcan zapato
""".split()

def build(lang, answers, w4, w5, w6, alphabet, norm, kbd):
    raw = expand(lang)
    words = {norm(w) for w in raw if w and w[0].islower() and "'" not in w and '.' not in w}
    valid = five(words, alphabet)
    vs = set(valid)
    def keep(lst, n=None, name=''):
        out, bad = [], []
        for w in dict.fromkeys(lst):
            if not re.fullmatch('[' + alphabet + ']+', w) or (n and len(w) != n) or (w not in words):
                bad.append(w); continue
            out.append(w)
        if bad: print(f'{lang} {name}: выброшено {len(bad)}: {" ".join(bad)}')
        return out
    ans = keep(answers, 5, 'ответы')
    h4, h5, h6 = keep(w4, 4, 'W4'), keep(w5, 5, 'W5'), keep(w6, 6, 'W6')
    blob = ''.join(valid)
    data = {'alphabet': alphabet, 'kbd': kbd, 'answers': ans, 'valid': blob, 'w4': h4, 'w5': h5, 'w6': h6}
    head = (f'/* Словари «5 букв» и «Виселицы» ({lang[:2]}), делает tools/words-build.py — руками не править.\n'
            f'   Допустимые слова: {"SCOWL/Aspell (Kevin Atkinson), LGPL; аффиксы Ispell, BSD" if lang == "en_US" else "RLA-ES (GPLv3 / LGPLv3 / MPL 1.1)"}. */\n')
    js = head + f'(window.DVOE_WORDS_ALL=window.DVOE_WORDS_ALL||{{}}).{lang[:2]}=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    out = ROOT / 'public' / f'words-{lang[:2]}.js'
    out.write_text(js, encoding='utf-8')
    print(f'{out.name}: допустимых {len(valid)}, ответов {len(ans)}, виселица {len(h4)}/{len(h5)}/{len(h6)}, {len(js)//1024} КБ')

build('en_US', EN_ANSWERS, EN_W4, EN_W5, EN_W6, 'abcdefghijklmnopqrstuvwxyz', lambda w: w.lower(),
      ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'])
build('es_ES', ES_ANSWERS, ES_W4, ES_W5, ES_W6, 'abcdefghijklmnñopqrstuvwxyz', lambda w: deacc(w.lower()),
      ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'])
