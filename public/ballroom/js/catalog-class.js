// Class Events 2026: product number | name | how many they stock | 3D options.
// Made by scripts/catalog/class-events.py from the catalogue's own text; @ lines start a category with its defaults.
export const CLASS_EVENTS = `
@chairs model=chair
1|Soft White Moon Chair|300|style=medallion frame=gold seat=white
2|Grey Moon Chair|200|style=medallion frame=gold seat=grey
3|Black Moon Chair|200|style=medallion frame=black seat=black
4|Soft White Chair|150|style=soft frame=gold seat=white
5|Soft Pink Chair|96|style=soft frame=gold seat=pink
6|Soft Blue Chair|90|style=soft frame=gold seat=lightblue
7|White Velvet Chair|300|style=soft frame=gold seat=white
8|White Velvet Rose Chair|150|style=channel frame=gold seat=white
9|Black Velvet Chair|95|style=soft frame=black seat=black tip=gold
10|Black Velvet Class Chair|200|style=arch frame=black seat=black
11|White Velvet Class Chair|200|style=arch frame=gold seat=white
12|King Chair|150|style=disc frame=gold seat=cream
13|White Heart Chair (Boucle Fabric)|150|style=heart frame=white seat=boucle-white
14|Black Heart Chair (Boucle Fabric)|150|style=heart frame=black seat=boucle-black
15|Grey Heart Chair (Boucle Fabric)|150|style=heart frame=black seat=boucle-grey
16|Lady White Chair (Boucle Fabric)|200|style=lady frame=boucle-white seat=boucle-white
17|Vanity White Chair (Boucle Fabric)|200|style=pill frame=boucle-white seat=boucle-white
18|Fat White Chair (Boucle Fabric)|200|style=fat frame=boucle-white seat=boucle-white
19|Elsie White Chair (Boucle Fabric)|150|style=elsie frame=boucle-white seat=boucle-white
20|Dudet White Chair (Boucle Fabric)|150|style=dudet frame=boucle-white seat=boucle-white
21|Black Butterfly Chair (Boucle Fabric)|150|style=butterfly frame=boucle-black seat=boucle-black
22|Tiffany White Chair (Boucle Fabric)|150|style=tiffany frame=boucle-white seat=boucle-white
23|Tiffany Burgundy Chair|120|style=tiffany frame=burgundy seat=burgundy
24|Chaddock White Chair (Boucle Fabric)|150|style=squareopen frame=white seat=boucle-white
25|Chaddock Green Chair|150|style=squareopen frame=gold seat=olive
26|Chaddock Burgundy Chair|120|style=squareopen frame=black seat=burgundy
27|Sybilla White Chair (Boucle Fabric)|200|style=pill frame=gold seat=white post=centre
28|Sybilla Green Chair|150|style=pill frame=gold seat=olive post=centre
29|White Wood Coffee Chair|50|style=cafe frame=white seat=green
30|Vintage Chair with Rattan Seat & Back|160|style=caneback frame=oak seat=cane
31|Victoria Chair with Padded Back and Seat|220|style=open frame=oak seat=cream
32|Victoria Chair with Rattan Back|220|style=caneback frame=oak seat=cream
33|White Vintage Wood Chair with Rattan Back|120|style=flare frame=oak seat=cream
34|Vintage Wood Chair with Padded Back|270|style=louis frame=oak seat=cream
35|Vintage Wood Chair with Rattan Back|270|style=louis frame=oak seat=cream back=cane
36|Buttoned Square Back Chair|170|style=bergere frame=beige seat=beige
37|Buttoned Round Back Chair|150|style=louis frame=oak seat=cream tuft=1
38|White Dior Chair|300|style=louis frame=white seat=white
39|Black Dior Chair|200|style=louis frame=black seat=black
40|Navy-Blue Dior Chair|120|style=louis frame=black seat=royal
41|Black & White Dior Chair|100|style=louis frame=black seat=stripe
42|Black Napoleon Chair|300|style=napoleon frame=black seat=black
43|Silver Steel Napoleon Chair|150|style=napoleon frame=silver seat=white
44|Brown Garden Cross Chair|200|style=crossback frame=walnut seat=natural
45|White Garden Chair With Cross Back|150|style=crossback frame=white seat=natural
46|Natural Wood Color U Chair|160|style=wishbone frame=oak seat=natural
47|Black U Chair|120|style=wishbone frame=black seat=black
48|Natural Wood Color C Chair|120|style=chorn frame=oak seat=cream
49|Transparent Ghost Chair|210|style=louis frame=clear seat=clear
50|Black Ghost Chair|188|style=ghostarm frame=black seat=black
51|Charlotte Black and Gold Chair|98|style=baroque frame=gold seat=black
52|Charlotte Off-White and Gold Chair|120|style=baroque frame=gold seat=ivory
53|Transparent Plexi Classic Chair|300|style=chiavari frame=clear seat=white
54|Smokey Plexi Classic Chair|110|style=chiavari frame=black seat=black
55|Blue Plexi Classic Chair|110|style=chiavari frame=lightblue seat=lightblue
56|Pink Plexi Classic Chair|110|style=chiavari frame=pink seat=pink
57|Green Plexi Classic Chair|110|style=chiavari frame=emerald seat=emerald
58|Kartal Green Plexi Chair|200|style=masters frame=green seat=green
59|Louis Chair with Square Rattan Back|210|style=flare frame=oak seat=cream
60|Verona Rattan Chair|160|style=verona frame=oak seat=cream
61|Livia Chair|210|style=bentwood frame=oak seat=cane
62|Riviera Chair with Rattan Back & Seat|210|style=riviera frame=oak seat=cane
63|Riviera Black Chair with Rattan Back & Seat|250|style=riviera frame=black seat=cane
64|Allen Chair with Curved Rattan Back|160|style=pill frame=oak seat=cream back=cane
65|Nova Chair With Rattan Back|160|style=canetub frame=oak seat=cream
66|Hazal White Chair (Boucle Fabric)|200|style=hazal frame=boucle-white seat=boucle-white
67|Viva White Chair (Boucle Fabric)|200|style=viva frame=boucle-white seat=boucle-white
68|The Wave Chair|160|style=wave frame=black seat=white
69|Antique White Garden Armchair|60|style=castiron frame=white seat=white
70|Black Garden Armchair|60|style=castiron frame=black seat=black
@stools model=stool
90|White Velvet Moon Stool|100|style=medallion frame=gold seat=white
91|Grey Velvet Moon Stool|60|style=medallion frame=gold seat=grey
92|Black Velvet Moon Stool|79|style=medallion frame=black seat=black
93|White Fat Stool (Boucle Fabric)|80|style=fat frame=boucle-white seat=boucle-white
94|Green Fat Stool|60|style=fat frame=olive seat=olive
95|Vanity Stool (Boucle Fabric)|60|style=pill frame=gold seat=white post=centre
96|White Boucle Stool (Boucle Fabric)|80|style=tub frame=gold seat=white
97|Black Boucle Stool (Boucle Fabric)|60|style=tub frame=gold seat=black
98|Black Velvet Stool|62|style=parsons frame=black seat=black
99|White Velvet Stool|26|style=parsons frame=white seat=white
100|White Dior Padded Stool|72|style=louis frame=white seat=white
101|Silver Steel Padded Stool|62|style=medallion frame=silver seat=white
102|Vintage Stool with Rattan Seat and Back|80|style=caneback frame=oak seat=cane
103|Bamboo Stool|60|style=rattan frame=rattan seat=cream
104|Brown Garden Stool With Cross Back|60|style=crossback frame=walnut seat=natural
105|Dior Gold & Black Stool|44|style=louis frame=gold seat=black
106|Vintage Wood Stool With Padded Back|60|style=louis frame=walnut seat=cream
107|Vintage Wood Stool With Rattan Back|100|style=louis frame=walnut seat=cream back=cane
108|Natural Wood Color C Stool|60|style=chorn frame=oak seat=cream
109|Brown Wood Stool|90|style=spindle frame=walnut seat=brown
110|Brown iron Stool|38|style=tolix frame=pewter seat=pewter
111|Black Ghost Stool|114|style=ghostarm frame=black seat=black
112|Transparent Ghost Stool|220|style=ghostarm frame=clear seat=clear
113|Gold Pipe Stool|60|style=pipe frame=gold seat=white
114|Gold Cage Stool|48|style=cage frame=gold seat=white
115|Silver Cage Stool|45|style=cage frame=silver seat=white
116|The Wave Stool|60|style=wave frame=black seat=white
117|Allen Stool with Curved Rattan Back|80|style=pill frame=oak seat=cream back=cane
118|Allen Black Stool with Curved Rattan Back|80|style=pill frame=black seat=cream back=cane
119|Hazal Stool (Boucle Fabric)|60|style=hazal frame=boucle-white seat=boucle-white
@dining model=table h=0.76
130|Table with Rattan Base & Glass Top|30|shape=round base=rattan finish=rattan top=glass w=1.8 d=1.8
131|Table with Round Woven Bamboo Base & Glass Top|30|shape=round base=bamboo finish=rattan top=glass w=1.8 d=1.8
132|Rectangle Light Beige Stone Table|34|shape=rect base=cyl finish=beigestone top=beigestone w=2.2 d=1
133|Rectangle Vintage Green Table|20|shape=rect base=fluted finish=greenwood top=wood w=2.4 d=1.2
134|Oval Ivory Table with Oval Base & Mirror Top|20|shape=oval base=ovalfluted finish=ivory top=mirror w=2.4 d=1.2
135|Oval Table with Ivory Oval Base & Mirror Top|10|shape=oval base=ovalfluted finish=ivory top=mirror w=4.8 d=1.2
136|Round Ivory Table with Mirror Top & Cylindrical Base|50|shape=round base=cylfluted finish=ivory top=mirror w=1.8 d=1.8
137|Rectangle Ivory Table with Mirror Top & Cylindrical Bases|60|shape=rect base=cylfluted finish=ivory top=mirror w=2.4 d=1.2
138|Table with Matte Silver C Shaped Base & Glass Top|30|shape=round base=cbase finish=brushedsilver top=glass w=1.8 d=1.8
139|Round Dark Marble Table|20|shape=round base=cyl finish=darkmarble top=darkmarble w=1.8 d=1.8
140|Rectangle Dark Marble Table|24|shape=rect base=boxbase finish=darkmarble top=darkmarble w=2.2 d=1
141|Rectangle White Marble Table|20|shape=rect base=boxbase finish=marble top=marble w=2.2 d=1
142|Rectangle White Wood Table With Mirror Top|50|shape=rect base=boxbase finish=white top=mirror w=2.4 d=1.2
143|Rectangle White Wood Table With Mirror Top|20|shape=rect base=boxbase finish=white top=mirror w=1.8 d=1.2
144|Rectangle White Wood Table|12|shape=rect base=boxbase finish=white top=white w=2.2 d=1
145|Rectangle White Wood Table With Mirror Top|20|shape=rect base=boxbase finish=white top=mirror w=2 d=1
146|White Wood Round Table With Mirror Top|40|shape=round base=boxbase finish=white top=mirror w=1.8 d=1.8
147|White Wood Square Table With Mirror Top|24|shape=square base=boxbase finish=white top=mirror w=1.8 d=1.8
148|White Wood V Shaped Table With Mirror Top|4|shape=vee base=boxbase finish=white top=mirror w=3 d=3
149|White Wood Half Circle Shaped Table With Glass Top|5|shape=half base=full finish=white top=glass w=3 d=1.5
150|Rectangle Black Wood Table With Mirror Top|45|shape=rect base=boxbase finish=black top=mirror w=2.4 d=1.2
151|Rectangle Black Wood Table|14|shape=rect base=boxbase finish=black top=black w=2 d=1
152|Black Wood Round Table With Mirror Top|18|shape=round base=boxbase finish=black top=mirror w=1.8 d=1.8
153|Black Wood Square Table With Mirror Top|16|shape=square base=boxbase finish=black top=mirror w=1.8 d=1.8
154|Black Wood Arc Table With Mirror Top|6|shape=arc base=boxbase finish=black top=mirror w=2.4 d=1.2
155|White Wood Arc Table With Mirror Top|18|shape=arc base=boxbase finish=white top=mirror w=2.4 d=1.2
156|Table With Box Base & Arc Glass Top|11|shape=arc base=boxbase finish=black top=glass w=2.4 d=1.2
157|Table With Black Box Base & Rectangle Black Glass Top|30|shape=rect base=boxbase finish=black top=blackglass w=2 d=1.2
158|Table with Gold Cone Base & Glass Top|20|shape=round base=cone finish=gold top=glass w=1.8 d=1.8
159|Table with Silver Cone Base & Glass Top|20|shape=round base=cone finish=silver top=glass w=1.8 d=1.8
160|Table with White Vintage Cone Base & Glass Top|40|shape=round base=baluster finish=white top=glass w=1.8 d=1.8
161|Round Legged Black Steel Table With Glass Top|30|shape=round base=turned finish=black top=glass w=1.8 d=1.8
162|Black Wood Love Table With Rectangle Glass Top|2|shape=rect base=love finish=black top=glass w=2 d=1
163|Table with Black Iron Cage Base & Rectangle Glass Top|12|shape=rect base=cage finish=black top=glass w=2 d=1.2
164|Table With Black Iron Base & Glass Top|15|shape=round base=cage finish=black top=glass w=1.8 d=1.8
165|Table with Gold Iron Base & Glass Top|15|shape=round base=cage finish=gold top=glass w=1.8 d=1.8
166|Table with Silver Diamond Base & Glass Top|20|shape=round base=diamond finish=silver top=glass w=1.8 d=1.8
167|Rectangle Gold Full Steel Table With Transparent Glass Top|20|shape=rect base=zigzag finish=gold top=glass w=2 d=1.2
168|Round Gold Full Steel Table With Transparent Top|20|shape=round base=cage finish=gold top=blackglass w=1.8 d=1.8
169|Table With Silver Steel Base & Glass Top|30|shape=round base=cage finish=silver top=glass w=1.8 d=1.8
170|Table With Gold Steel Base & Glass Top|30|shape=round base=cage finish=gold top=glass w=1.8 d=1.8
171|Square Gold Steel Table With Rings Frame|16|shape=square base=turned finish=gold top=mirror w=1.8 d=1.8
172|Rectangle Gold Steel Table with Rings Frame|20|shape=rect base=turned finish=gold top=glass w=2 d=1.2
173|Table with Gold Steel Oval Fish Scale Base & Oval Glass Top|10|shape=oval base=scale finish=gold top=glass w=2.2 d=1.4
174|Table with Gold Steel Round Fish Scale Base & Glass Top|20|shape=round base=scale finish=gold top=glass w=1.8 d=1.8
175|Table With Silver Zigzag Base & Rectangle Glass Top|25|shape=rect base=zigzag finish=silver top=glass w=2 d=1.2
176|Table With Gold Zigzag Base & Rectangle Glass Top|20|shape=rect base=zigzag finish=gold top=glass w=2 d=1.2
177|Rectangle Gold Full Mirror Table with Striped Top|23|shape=rect base=zigzag finish=goldmirror top=goldmirror w=2 d=1
178|Rectangle Gold Full Mirror Table with Plain Top|10|shape=rect base=zigzag finish=goldmirror top=goldmirror w=2 d=1
179|Rectangle Silver Full Mirror Table|30|shape=rect base=boxbase finish=mirror top=mirror w=2 d=1
180|Rectangle Silver Full Mirror Table with Crushed Mirror Frame|25|shape=rect base=boxbase finish=mirror top=mirror w=2 d=1
181|Rectangle Silver Full Mirror Table|30|shape=rect base=boxbase finish=mirror top=mirror w=2.4 d=1.2
182|Round Silver Full Mirror Table with Crushed Mirror Frame|29|shape=round base=boxbase finish=mirror top=mirror w=1.8 d=1.8
183|Square Gold Full Mirror Table with Crushed Mirror Frame|12|shape=square base=boxbase finish=goldmirror top=goldmirror w=1.8 d=1.8
184|Square Silver Full Mirror Table with Crushed Mirror Frame|20|shape=square base=boxbase finish=mirror top=mirror w=1.8 d=1.8
185|Table with Rectangle Brown Vintage Top & Black Iron Base|40|shape=rect base=xiron finish=black top=walnut w=2 d=1
186|Table with Rectangle Silver Steel Top & Black Iron Base|20|shape=rect base=xiron finish=black top=silver w=2 d=1
187|Round Navy-Blue Velvet Table|12|shape=round base=cyl finish=velvet-royal top=mirror w=1.8 d=1.8
188|Rectangle White Vintage Decorated Table (Baroque Style)|32|shape=rect base=carved finish=white top=white w=2.2 d=1.1
189|Round Brown Wood Table|16|shape=round base=slats finish=walnut top=wood w=1.6 d=1.6
190|Rectangle Brown Wood Table with A Wood-Cuts Top|10|shape=rect base=slats finish=walnut top=wood w=2 d=1
191|Rectangle Brown Wood Table|50|shape=rect base=slats finish=walnut top=wood w=2 d=1
192|Square Brown Wood Table|16|shape=square base=slats finish=walnut top=wood w=1.6 d=1.6
193|Rectangle Light Wood Color Table|30|shape=rect base=boxbase finish=oak top=wood w=2.4 d=1.2
194|Round Light Wood Color Table|20|shape=round base=cylfluted finish=oak top=wood w=1.8 d=1.8
195|Table with Plexi Base & Glass Top|30|shape=round base=plexi finish=clear top=glass w=1.8 d=1.8
196|Donut Shaped Table with Plexi Base and Glass Top|7|shape=round base=plexi finish=clear top=glass w=3 d=3 hole=1.4
197|Donut Shaped Table Glass Top with Cylindrical Base|4|shape=round base=cylfluted finish=ivory top=glass w=3 d=3 hole=1.4
198|Donut Shaped Table Glass Top with Natural Wood Base|4|shape=round base=natural finish=oak top=glass w=3.2 d=3.2 hole=1.6
199|Donut Shaped Black Wood Table With Mirror Top|4|shape=round base=turned finish=black top=mirror w=3.2 d=3.2 hole=1.6
200|Donut Shaped White Wood Table With Mirror Top|6|shape=round base=turned finish=white top=mirror w=3.2 d=3.2 hole=1.6
201|Donut Shaped Brown Wood Table|4|shape=round base=turned finish=walnut top=wood w=3.2 d=3.2 hole=1.6
202|8 Ribbed Donut Shaped Full Mirror Table|4|shape=round base=turned finish=silver top=mirror w=3.2 d=3.2 hole=1.6
203|Donut Shaped Gold Steel Table|4|shape=round base=turned finish=gold top=glass w=3.4 d=3.4 hole=1.8
204|Donut Shaped Full Mirror Table|4|shape=round base=turned finish=silver top=mirror w=3.2 d=3.2 hole=1.6
205|Donut Shaped Table With Silver ZigZag Base|4|shape=round base=zigzag finish=silver top=glass w=3 d=3 hole=1.4
206|Donut Shaped Table With Gold ZigZag Base|4|shape=round base=zigzag finish=gold top=glass w=3 d=3 hole=1.4
207|Oval Table With Black Glass Top|4|shape=stadium base=boxbase finish=black top=blackglass w=4.8 d=1.2
208|Oval Table With White Glass Top|3|shape=stadium base=boxbase finish=white top=whiteglass w=4.8 d=1.2
209|Oval Table With Mirror Top|10|shape=stadium base=boxbase finish=black top=mirror w=4.8 d=1.2
210|Gold Steel Oval Legged Table With Black Glass Top|4|shape=stadium base=ovallegs finish=gold top=blackglass w=4.8 d=1.2
211|Gold Steel Oval Legged Table With Mirror Top|4|shape=stadium base=ovallegs finish=gold top=mirror w=4.8 d=1.2
212|Gold Steel Oval Legged Table With White Glass Top|3|shape=stadium base=ovallegs finish=gold top=whiteglass w=4.8 d=1.2
213|Small Oval Legged Gold Steel Table With Mirror OR Black Glass Top|12|shape=stadium base=ovallegs finish=gold top=mirror w=2.4 d=1.2
214|Small Oval Table With Black OR White Wood Box Base & Mirror Top|12|shape=stadium base=boxbase finish=black top=mirror w=2.4 d=1.2
215|Small Oval Table With Silver OR Gold Steel Base & Mirror Top|12|shape=stadium base=zigzag finish=gold top=mirror w=2.4 d=1.2
216|Round Mirror Top|50|shape=round base=drum finish=white top=mirror w=1.8 d=1.8 cloth=floor clothColor=white
217|Round Table With Tablecloth||shape=round base=drum finish=white top=white w=1.6 d=1.6 cloth=floor clothColor=white
218|Rectangle Table With Tablecloth|20|shape=rect base=block finish=white top=white w=1.8 d=1.2 cloth=floor clothColor=white
@buffet model=table h=0.76
219|Buffet Table With Tablecloth||shape=rect base=block finish=white top=white w=1.8 d=0.8 cloth=floor clothColor=white
@cakes model=table shape=round base=wheelcake h=0.85 w=1.2 d=1.2
230|Ivory Fluted Cylindrical Cake Table With Wheels|2|finish=ivory top=ivory flat=fluted
231|Black Fluted Cylindrical Cake Table With Wheels|1|finish=black top=black flat=fluted
232|Mint Green Fluted Cylindrical Cake Table With Wheels|1|finish=jade top=jade flat=fluted
233|Full Mirror Cake Table with Wheels|1|base=zigzag finish=mirror top=mirror h=0.9
234|Silver Full Steel Cake Table With Wheels|1|base=zigzag finish=silver top=mirror h=0.9
235|Gold Full Steel Cake Table With Wheels|1|base=zigzag finish=goldmirror top=mirror h=0.9
236|Gold Cake Table with Wheels|1|base=slats finish=gold top=mirror h=0.7 w=0.9 d=0.9
237|Ivory Cake Table with Wheels|1|base=cage finish=ivory top=glass
238|Black Cake Table with Wheels|1|base=cage finish=black top=glass
239|Gold Cake Table with Wheels|1|base=cage finish=gold top=glass
@cocktail model=table shape=round h=1 w=0.8 d=0.8
241|Oura Round Cocktail Table|24|base=soft finish=beigestone top=glass
242|Dune Round Cocktail Table|12|base=dune finish=beigestone top=glass
243|Turbo Round Cocktail Table|6|base=turbo finish=beigestone top=glass
244|Round Light Beige Stone Texture Cocktail Table|12|base=cyl finish=beigestone top=beigestone
245|Black Wood Cylindrical Cocktail Table|20|base=cyl finish=black top=black
246|White Wood Cylindrical Cocktail Table|12|base=cyl finish=white top=white
247|Black Fluted Cylindrical Cocktail Table|20|base=cylfluted finish=black top=black
248|Ivory Fluted Cylindrical Cocktail Table|40|base=cylfluted finish=ivory top=ivory
249|Ivory Oval Cocktail Table with Wood Top & Fluted Cylindrical Base|12|shape=oval base=ovalfluted finish=ivory top=oak w=2 d=0.8
250|Ivory Rectangle Cocktail Table Curved end & Fluted Cylindrical Base|12|shape=stadium base=ovalfluted finish=ivory top=ivory w=1.8 d=0.6
251|Rectangle Cocktail Table with Glass Top & Natural Wood Base|16|shape=rect base=boxbase finish=oak top=glass w=2 d=0.8
252|Rectangle Cocktail Table with Mirror Top & White Wood Base|18|shape=rect base=boxbase finish=white top=mirror w=2 d=0.8
253|Round Oak Wood Cocktail Table|10|base=aframe finish=walnut top=wood w=0.7 d=0.7
254|Rectangle Oak Wood Cocktail Table|12|shape=rect base=aframe finish=walnut top=wood w=1.8 d=0.6
255|Square Pallet Cocktail Table|17|shape=square base=boxbase finish=walnut top=wood
256|Rectangle Pallet Cocktail Table|20|shape=rect base=boxbase finish=walnut top=wood w=1.8 d=0.6
257|Round Woven Bamboo Base with Black Top Cocktail Table|40|base=bamboo finish=rattan top=black
258|Light Wood Barrel Cocktail Table With Glass Top|20|base=barrel finish=oak top=glass
259|Brown Wood Barrel Cocktail Table With Glass Top|20|base=barrel finish=walnut top=glass
260|Brown Wood Barrel Cocktail Table|10|base=barrel finish=walnut top=wood
261|Square Pyramidal Cocktail Table|6|shape=square base=pyramid finish=walnut top=wood metal=1
262|Rectangle Pyramidal Cocktail Table|10|shape=rect base=pyramid finish=walnut top=wood w=1.8 d=0.7 metal=1
263|Round Cocktail Table of Tree Trunk Top & Black Metal Base|11|shape=trunk base=aframe finish=black top=walnut w=1 d=1
264|Rectangle Cocktail Table of Wood Trunk Top & Black Metal Base|10|shape=trunk base=hairpin finish=black top=walnut w=2 d=0.75
265|Round Brown Wood Bamboo Cocktail Table|10|base=slats finish=walnut top=glass
266|Round White Wood Bamboo Cocktail Table|10|base=slats finish=whitewood top=glass
267|Square Brown Wood Cocktail Table With Cross Base|10|shape=square base=xleg finish=walnut top=wood
268|Round White Vintage Cocktail Table (Baroque Style)|14|base=carved finish=white top=white w=1 d=1
269|Round White Vintage Cocktail Table With Cone Base (French Style)|40|base=baluster finish=white top=white
270|Rectangle White Vintage Cocktail Table With Cone Base (French Style)|20|shape=rect base=baluster finish=white top=white w=1.8 d=0.6
271|Rectangle White Vintage Cocktail Table (Baroque Style)|10|shape=rect base=carved finish=white top=white w=1.8 d=0.7
272|Rectangle Gold Wood Cocktail Table (Baroque Style)|7|shape=rect base=carved finish=gold top=gold w=1.8 d=0.7
273|Cocktail Table With Glass Top & Black Iron Base|18|base=curvelegs finish=black top=glass
274|Cocktail Table with Black Iron Barrel & Black Wood Top|6|base=barrel finish=black top=black w=0.9 d=0.9 h=0.9
275|Rectangle Black Wood Cocktail Table With Mirror Top|30|shape=rect base=slab finish=black top=black w=1.8 d=0.6 h=1.1
276|Rectangle White Wood Cocktail Table With Mirror Top|30|shape=rect base=slab finish=white top=white w=1.8 d=0.6 h=1.1
277|Round White Top Cocktail Table with White Base|30|base=bull finish=white top=white
278|Round White Top Cocktail Table with Matte Gold Base|20|base=bull finish=brushedgold top=white
279|Round Black Top Cocktail Table with Matte Black Base|20|base=bull finish=black top=black h=1.05
280|Round Black Top Cocktail Table with Black Decorative Base|16|base=bistro finish=black top=black h=1.05
281|Square Full Mirror Cocktail Table|17|shape=square base=zigzag finish=mirror top=mirror
282|Rectangle Full Mirror Cocktail Table|20|shape=rect base=zigzag finish=mirror top=mirror w=1.8 d=0.6
283|Rectangle Legged Silver Steel Cocktail Table with Mirror Top|11|shape=rect base=legs finish=silver top=mirror w=1.8 d=0.9
284|Rectangular Legged Silver Steel Cocktail Table with Silver Steel Top|11|shape=rect base=legs finish=silver top=silver w=2 d=1
285|Silver Steel Barrel Cocktail Table|10|base=cage finish=silver top=glass
286|Square Glass Cocktail Table with Silver Curved Legs|10|shape=square base=curvelegs finish=silver top=glass w=0.5 d=0.5
287|Cocktail Table with Glass Top & Black Iron Base|6|base=cage finish=black top=glass
288|Cocktail Table with Glass Top & Silver Iron Base|4|base=cage finish=silver top=glass
289|Cocktail Table with Glass Top & Gold Iron Base|10|base=cage finish=gold top=glass
290|Cocktail Table with Glass Top & Gold Diamond Shaped Base|20|base=diamond finish=gold top=glass
291|Gold Steel Cocktail Table (Pyramidal Shape)|20|base=cone finish=gold top=gold w=0.6 d=0.6
292|Silver Steel Cocktail Table (Pyramidal Shape)|16|base=cone finish=silver top=silver w=0.6 d=0.6
293|Round Cocktail Table With Glass Top & Silver Steel Base|47|base=pole finish=silver top=glass w=0.6 d=0.6
294|Rectangle Gold Steel Cocktail Table with Mirror Top|12|shape=rect base=turned finish=gold top=mirror w=1.8 d=0.6
295|Round Wood High Dining Table with Mirror Top|6|base=boxbase finish=white top=mirror w=1.8 d=1.8 h=0.9
296|Full Mirror High Dining Table|6|shape=square base=boxbase finish=mirror top=mirror w=1.8 d=1.8 h=0.9
@lounge model=sofa
310|White Velvet Curved Crescent Couch|10|style=crescent color=white
311|White Boucle Curved Crescent Single Couch|22|style=tubchair color=boucle-white
312|Fringes White Velvet Couch|10|style=tubsofa color=white
313|Fringes White Velvet Single Couch|16|style=tubchair color=white
314|Boho Rattan Couch With Open Back|10|style=bohosofa color=cream open=1
315|Boho Rattan Couch With Closed Back|10|style=bohosofa color=cream
316|Boho Rattan Single Couch|20|style=bohochair color=cream
317|Boho Rattan Corner Couch|16|style=bohocorner color=cream
318|Selma Triple Couch|10|style=selma color=cream
319|Selma Single Couch|20|style=selmachair color=cream
320|Athens Single Rounded Couch|12|style=athens color=cream
321|Boho Rattan Square Island Couch|4|style=island color=cream
322|Wrought Black Iron Double Couch|12|style=ironsofa color=white
323|Wrought Black Iron Single Couch|32|style=ironchair color=white
324|Wrought Black Iron Ottoman|24|style=ironottoman color=white
325|Wrought Black Iron Bench|6|style=ironbench color=white
326|Wrought Black Iron Tuxedo Couch Set|2|style=tuxedo color=white
327|Black Arc-Shaped Velvet Couch|2|style=arc color=black
328|Light Beige Arc-ShapedVelvet Couch|2|style=arc color=beige
329|Black Velvet Couch|32|style=armless color=black
330|Light Beige Velvet Couch|40|style=armless color=beige
331|Grey Velvet Couch|12|style=armless color=grey
332|Dark Green Velvet Couch|16|style=armless color=emerald
333|Olive Green Velvet Couch|8|style=armless color=moss
334|Olive Green Velvet Plain Couch|15|style=armless color=moss plain=1
335|Black Velvet Donut Shaped Couch|2|style=donut color=black
336|Light Beige Velvet Donut Shaped Couch|4|style=donut color=beige
337|Olive Green Velvet Donut Shaped Couch|2|style=donut color=moss
338|Black Velvet Oval Couch - Island Shaped|2|style=pod color=black
339|Light Beige Velvet Oval Couch - Island Shaped|4|style=pod color=beige
340|Olive Green Velvet Oval Couch - Island Shaped|2|style=pod color=moss
341|Black Velvet Rectangle Couch - Island Shaped|5|style=podrect color=black
342|Light Beige Velvet Rectangle Couch - Island Shaped|8|style=podrect color=beige
343|Light Beige Velvet Donut Shaped Couch|15|style=curve color=beige
344|Black Velvet Half Moon Shaped Couch|14|style=halfmoon color=black
345|White Velvet Half Moon Shaped Couch|28|style=halfmoon color=white
346|Navy Blue Velvet Half Moon Shaped Couch|8|style=halfmoon color=royal
347|Dark Green Velvet Half Moon Shaped Couch|8|style=halfmoon color=emerald
348|Fringes Yellow Half Moon Shaped Couch|10|style=halfmoon color=yellow fringe=1
349|White Velvet Corner Couch - L Shaped Corner|8|style=corner color=white
350|Black Velvet Corner Couch - L Shaped Corner|8|style=corner color=black
351|Rollback Light Beige Velvet Couch|2|style=rollback color=beige
352|White Curved Boucle Triple Couch|12|style=blobsofa color=boucle-white
353|White Curved Boucle Single Couch|24|style=blobchair color=boucle-white
354|Navy Blue Curved Velvet Triple Couch|3|style=blobsofa color=royal
355|Navy Blue Curved Velvet Single Couch|12|style=blobchair color=royal
356|Apple Green Curved Triple Couch|11|style=blobsofa color=apple
357|Apple Green Curved Single Couch|16|style=blobchair color=apple
358|White Boucle Double Couch With Black Metal Frame|8|style=framesofa color=boucle-white
359|White Boucle Couch With Black Metal Frame|16|style=framechair color=boucle-white
360|Burgundy Velvet Couch|4|style=tubsofa color=burgundy
361|Burgundy Velvet Couch|16|style=tubchair color=burgundy
362|Honey Gold Velvet Couch|4|style=tubsofa color=honey
363|Honey Gold Velvet Couch|16|style=tubchair color=honey
364|Vintage White Wooden Triple Couch|6|style=louissofa color=white legs=white
365|Vintage White Wooden Single Couch|12|style=louischair color=white legs=white
366|White Vintage Curved Single Couch|12|style=canechair color=white pillow=white
367|Vintage Brown Wooden Double Couch|10|style=louissofa color=cream wood=walnut
368|Vintage Brown Wooden Single Couch|30|style=louischair color=cream wood=walnut
369|Light Wood Double Couch|15|style=woodsofa color=cream wood=oak
370|Vintage Green Wooden Triple Couch|8|style=woodsofa color=cream wood=greenwood
371|Vintage Green Wooden Single Couch|16|style=woodchair color=cream wood=greenwood
372|Classic Oak Wood Bench With Arms & Backrest|8|style=oakbench color=cream wood=walnut
373|Classic Oak Wood Armchair|24|style=oakchair color=cream wood=walnut
374|Small Oak Wood Seat|20|style=oakstool color=cream wood=walnut
375|Brown Wood Vintage Bench With Backrest|20|style=bench color=cream wood=walnut w=1.6
376|Brown Wood Vintage Bench With Backrest|24|style=bench color=cream wood=walnut w=2
377|White Wood Vintage Bench With Backrest|12|style=bench color=cream wood=whitewood w=2
378|White Wood Vintage Bench With Backrest|13|style=bench color=cream wood=whitewood w=1.8
379|White Donut Shaped Couch (Boucle Fabric)|2|style=ringbig color=boucle-white
380|Modular Curved Sectional Couch Banana Shaped (Boucle Fabric)|1|style=banana color=boucle-white
381|Bubble Shaped Sectional Couch (Boucle Fabric)|1|style=bubble color=boucle-white
382|Arc-Shaped Couch (Boucle Fabric)|1|style=arc color=boucle-white
383|Burgundy Bench with Cylindrical Backrest|8|style=bolster color=burgundy
384|White Bench with Cylindrical Backrest|4|style=bolster color=white
385|Buttoned White Velvet Garden Bench|10|style=tuftbench color=white
@pouf model=pouf
401|U Shaped White Boucle Ottoman|16|style=ushape color=boucle-white
402|Fringe Triangular White Velvet Ottoman|24|style=triangle color=cream
403|Square Boho Rattan Ottoman|40|style=cube color=wicker
404|White Boucle Ottoman With Backrest|150|style=chair color=boucle-white
405|Black Velvet Ottoman With Backrest|20|style=chair color=black
406|White Velvet Ottoman With Backrest|20|style=chair color=white
407|Green Velvet Ottoman With Backrest|34|style=chair color=emerald
408|Burgundy Velvet Ottoman With Backrest|8|style=chair color=burgundy
409|Yellow Ottoman With Backrest|16|style=chair color=yellow
410|Rust Orange Ottoman With Backrest|16|style=chair color=orange
411|White Ottoman With Decorative Green Backrest|24|style=chair color=white accent=green
412|White Boucle Ottoman With Backrest|24|style=chair color=boucle-white
413|Round White Velvet Tiered Ottoman|20|style=stacked color=white
414|Round Olive Green Velvet Tiered Ottoman|20|style=stacked color=moss
415|Anabel Round White Velvet Ottoman|30|style=bubble color=white
416|Vintage Buttoned Ottoman With Backrest|26|style=tiny color=cream
417|Round Black Velvet Ottoman|40|style=round color=black
418|Round White Velvet Ottoman|60|style=round color=white
419|Round Navy Blue Velvet Ottoman|40|style=round color=royal
420|Round Dark Green Velvet Ottoman|20|style=round color=emerald
421|Round Light Green Velvet Ottoman|12|style=round color=lime
422|Round Dusty Rose Ottoman|12|style=round color=dustyrose
423|Round Velvet Light Pink Ottoman|30|style=round color=rose
424|Round Red Velvet Ottoman|10|style=round color=red
425|Round Grey Velvet Ottoman|24|style=round color=grey
426|Round Olive Green Velvet Ottoman|20|style=round color=moss
427|Round Orange Velvet Ottoman|30|style=round color=orange
428|Round Blue Ottoman|8|style=round color=blue
429|Round Burgundy Velvet Ottoman|16|style=round color=burgundy
430|Round Yellow Velvet Ottoman|60|style=round color=yellow
431|Round Yellow Chanel Ottoman|10|style=fluted color=yellow
432|Round Tiger Ottoman|14|style=round color=tiger
433|Round Red Buttoned Ottoman|10|style=tufted color=red
434|Volcano White Fringes Ottoman|30|style=volcano color=white
435|Volcano Black Fringes Ottoman|30|style=volcano color=black
436|Black Velvet High Ottoman|40|style=high color=black
437|White Velvet High Ottoman|40|style=high color=white
438|Pink Velvet High Ottoman|16|style=high color=fuchsia
439|Grayish Blue High Ottoman|40|style=high color=bluegrey
440|Rust Orange High Ottoman|16|style=high color=orange
441|Linea Round Boho Ottoman|12|style=knit color=tan
442|Laurel Round Boho Ottoman|6|style=knit color=sage
443|Rope Round Boho Ottoman|12|style=rope color=tan
444|Indian Earth-Tone Ottoman|10|style=rope color=tan
445|Indian Blue/Green Ottoman|10|style=kilim color=kilim
446|Brown Wood Box With Burlap Seat|27|style=box color=burlap
@coffee model=table h=0.45 shape=round
460|Rectangle Grid Coffee Table Set|10|shape=rect base=grid finish=walnut top=wood w=1 d=0.5 h=0.35
461|Petrol Green Murano Glass Coffee Table|10|base=blobs finish=murano-green top=murano-green w=0.55 d=0.55 h=0.3
462|Amber Murano Glass Side Table|10|base=blobs finish=murano-amber top=murano-amber w=0.37 d=0.37
463|Beige Cesar Side Table|12|base=hourglass finish=beigestone top=beigestone w=0.4 d=0.4 h=0.5
464|Beige Alba Dome Side Table|12|base=dome finish=beigestone top=beigestone w=0.4 d=0.4 h=0.46
465|Beige Alma Cross-Shaped Side Table|12|base=cross finish=beigestone top=beigestone w=0.4 d=0.4 h=0.46
466|Beige Greta Hourglass Side Table|12|base=hourglass finish=beigestone top=beigestone w=0.35 d=0.35
467|Beige Danae Coffee Table|6|shape=pebble base=blobs finish=beigestone top=beigestone w=1.45 d=0.85 h=0.4
468|Beige Mono Round Coffee Table|6|base=cyl finish=beigestone top=beigestone w=1.2 d=1.2
469|The Pure River Stone Coffee Table|16|shape=pebble base=boulder finish=beigestone top=none w=0.8 d=0.5
470|Round Glass Coffee Table - Black Frame|10|base=legbox finish=black top=glass w=1.05 d=1.05 h=0.5
471|Rectangle Glass Coffee Table - Black Frame|12|shape=rect base=legbox finish=black top=glass w=1.2 d=0.6
472|3-Tier Black Nesting Tables|12|base=nesting finish=black top=black w=0.35 d=0.35 h=0.65
473|Volcano White Fringes Side Table With Mirror Top|30|base=volcano finish=white top=mirror w=0.4 d=0.4
474|Volcano Black Fringes Side Table With Mirror Top|30|base=volcano finish=black top=mirror w=0.4 d=0.4
475|Martini White Coffee Table Set|20|base=martini finish=white top=white w=0.72 d=0.72
476|Martini Black Coffee Table Set|20|base=martini finish=black top=black w=0.72 d=0.72
477|Martini Bronze Coffee Table Set|12|base=martini finish=bronze top=bronze w=0.72 d=0.72
478|Floating Tablecloth Side Table|19|base=ghostcloth finish=clear top=glass w=0.4 d=0.4 h=0.5
479|White Wood Cloud Shaped Coffee Table|20|shape=cloud base=blobs finish=white top=white w=1.25 d=1.05
480|White Wood Beans Shaped Coffee Table Set|12|shape=beans base=blobs finish=white top=white w=1.25 d=0.7
481|Light Wood Color Beans Shaped Coffee Table Set|16|shape=beans base=blobs finish=oak top=wood w=1.25 d=0.7
482|Woven Rattan Basket Side Table|20|base=basket finish=wicker top=oak w=0.5 d=0.5 h=0.6
483|Classic Oak Wood Side Table Set|20|base=aframe finish=walnut top=wood w=0.4 d=0.4 h=0.6
484|Mushroom Brown Wood Side Table Set|24|base=mushroom finish=walnut top=wood w=0.5 d=0.5 h=0.6
485|Solid Wood Side Table with Black Hairpin Legs|12|shape=trunk base=hairpin finish=black top=walnut w=0.4 d=0.4 h=0.5
486|Vintage Green Wooden Coffee Table|8|shape=rect base=full finish=greenwood top=wood w=1.2 d=0.7 h=0.4
487|Rectangle White Vintage Wood Coffee Table|12|shape=rect base=carved finish=white top=white w=1.1 d=0.6
488|Rectangle Brown Vintage Wood Coffee Table|4|shape=rect base=carved finish=walnut top=wood w=1.1 d=0.7
489|Rectangle Brown Wood Coffee Table|6|shape=rect base=slab finish=walnut top=wood w=1.2 d=0.8 h=0.4
490|Rectangle Vintage Rustic White Pallet Coffee Table|6|shape=rect base=pallet finish=whitewood top=wood w=1.2 d=0.8 h=0.4
491|Round White Vintage Wood Coffee Table|4|base=baluster finish=white top=white w=0.8 d=0.8
492|Round White Vintage Wood Coffee Table|7|base=baluster finish=white top=white w=1 d=1
493|White Vintage Side Table With Marble Top|20|base=carved finish=white top=marble w=0.4 d=0.4 h=0.6
494|White Side Table With Marbled Top|17|base=tulip finish=white top=marble w=0.45 d=0.45 h=0.6
495|Gold Iron Coffee Table With Glass Top|20|base=cage finish=gold top=glass w=0.8 d=0.8 h=0.5
496|Curved Gold Iron Coffee Table With Glass Top|8|base=cage finish=gold top=glass w=0.8 d=0.8 h=0.5
497|Curved Black Iron Coffee Table With Glass Top|4|base=cage finish=black top=glass w=0.8 d=0.8 h=0.5
498|Gold Steel Side Table With Mirror Top|12|base=legs finish=gold top=mirror w=0.4 d=0.4 h=0.55
499|Rectangle Mirrored Center Table With Steel Box Base|15|shape=rect base=boxbase finish=mirror top=mirror w=2 d=1
500|Rectangle Mirrored Center Table With Steel Box Base|20|shape=rect base=boxbase finish=mirror top=mirror w=1.8 d=0.6
501|Rectangle Mirrored Coffee Table With Steel Box Base|20|shape=rect base=boxbase finish=mirror top=mirror w=0.9 d=0.6
502|Square Mirrored Coffee Table With Box Base|17|shape=square base=boxbase finish=mirror top=mirror w=0.8 d=0.8
503|Rectangle Mirrored Coffee Table With Mirrored Legs|42|shape=rect base=legs finish=mirror top=mirror w=0.9 d=0.6
504|Black Glass Coffee Table with Silver Curved Legs|15|shape=rect base=curvelegs finish=silver top=blackglass w=1.1 d=0.7
505|Square Steel Coffee Table|10|shape=square base=legbox finish=silver top=silver w=0.9 d=0.9 h=0.4
506|Square Steel Side Table|8|shape=square base=legbox finish=silver top=silver w=0.5 d=0.5 h=0.5
507|Silver Steel Barrel With Glass Top|12|base=barrel finish=silver top=glass w=0.8 d=0.8
508|Gold Round Barrel Coffee Table|6|base=barrel finish=gold top=gold w=0.55 d=0.55 h=0.5
509|Round Silver Coffee Table With Black Base|2|base=xleg finish=black top=silver w=1 d=1
510|Round Copper Coffee Table|8|base=legs finish=copper top=copper w=0.8 d=0.8
511|Round Silver Steel Service Table|40|base=tulip finish=silver top=silver w=0.5 d=0.5 h=0.4
512|Oval Glass Coffee Table With Black Iron Base|8|shape=oval base=cage finish=black top=glass w=1.6 d=0.8 h=0.7
513|Bistro Table With Round Dark Marble Top& Black Iron Base|16|base=cage finish=black top=darkmarble w=0.9 d=0.9 h=0.7
514|Black Wood Cylindrical Coffee Table with Mirror Top|16|base=cyl finish=black top=mirror w=0.8 d=0.8 h=0.65
515|Black Garden Floral Bistro Table|10|base=floral finish=black top=none w=0.76 d=0.76 h=0.65
516|Antique White Garden Floral Bistro Table|10|base=floral finish=white top=none w=0.76 d=0.76 h=0.65
517|Bistro Table With White Base|20|base=bull finish=white top=white w=0.8 d=0.8 h=0.7
518|Bistro Table With Matte Gold Base|16|base=bull finish=brushedgold top=white w=0.8 d=0.8 h=0.7
519|Bistro Table With White Vintage Base|20|base=bistro finish=white top=white w=0.8 d=0.8 h=0.7
520|Bistro Table With Decorative Black Base|42|base=bistro finish=black top=black w=0.8 d=0.8 h=0.7
521|Bistro Table With Matte Black Base|16|base=tulip finish=black top=black w=0.8 d=0.8 h=0.7
522|Round White Coffee Table|6|base=aframe finish=white top=white w=0.9 d=0.9
523|Rectangle Brown Wood Center Table - Box Shaped|8|shape=rect base=full finish=walnut top=wood w=1.8 d=1 h=0.5
524|Brown Wood Console|4|shape=rect base=slab finish=walnut top=wood w=1.8 d=0.4 h=0.7
@plates model=charger
541|Sea Breeze Clear Glass Charger Plate|580|style=wavy color=clear
542|Bubble Glass Charger Plate|580|style=bubble color=clear
543|Mirror Charger Plate With Diamond Rim|320|style=diamond color=mirror
544|White Alabaster Glass Charger Plate|560|style=alabaster color=white
545|Smokey Alabaster Glass Charger Plate (Smoke Color)|580|style=alabaster color=smoke
546|Turquoise Alabaster Glass Charger Plate|360|style=alabaster color=turquoise
547|Blue Ocean Glass Charger Plate|380|style=ocean color=blue
548|Royal Blue Glass Charger Plate|550|style=rim color=cobalt
549|Glass Charger Plate Decorated in White & Blue I|500|style=china color=blue
550|Glass Charger Plate Decorated in White & Blue II|280|style=china color=navy
551|Glass Charger Plate – Clear Embossed I|540|style=embossed color=clear
552|Glass Charger Plate – Clear Embossed II|560|style=lace color=clear
553|Clear Glass Charger Plate with Thin Gold Rim|1000|style=rim color=clear rim=gold
554|Clear Glass Charger Plate with Wide Gold Rim|440|style=rim color=clear rim=gold wide=1
555|Clear Glass Charger Plate With Silver Rim|600|style=rim color=clear rim=silver
556|Glass Charger Plate With Black Rim|450|style=rim color=clear rim=black
557|Star Shaped Glass Charger Plate With Gold Rim|600|style=star color=clear rim=gold
558|Star Shaped Glass Charger Plate With Silver Rim|600|style=star color=clear rim=silver
559|Silver Beaded Glass Charger Plate|780|style=beaded color=clear rim=silver
560|Gold Beaded Glass Charger Plate|540|style=beaded color=clear rim=gold
561|Clear Beaded Glass Charger Plate|700|style=beaded color=clear
562|Silver Sun Shaped Glass Charger Plate|650|style=sun color=silver
563|Gold Sun Shaped Glass Charger Plate|700|style=sun color=gold
564|Transparent Sun Shaped Glass Charger Plate|620|style=sun color=clear
565|Clear Crystal Glass Charger Plate|400|style=sunburst color=clear
566|Glass Charger Plate Decorated in Black & Gold|350|style=baroque color=black rim=gold
567|Glass Charger Plate Decorated in Black & Silver|400|style=baroque color=black rim=silver
568|Gold Flower Shaped Glass Charger Plate|500|style=flower color=gold
569|Silver Flower Shaped Glass Charger Plate|560|style=flower color=silver
570|Glass Charger Plate Decorated in White & Gold|260|style=baroque color=white rim=gold
571|Pink Glass Charger Plate|360|style=embossed color=pink
572|Black Glass Charger Plate|380|style=embossed color=black
573|White Glass Charger Plate|660|style=embossed color=white
574|Blue Glass Charger Plate|380|style=embossed color=blue
575|Green Glass Charger Plate|400|style=embossed color=green
576|Purple Glass Charger Plate|420|style=embossed color=purple
577|White Glass Charger Plate With Partial Color Decoration|240|style=swirl color=white
578|Black Acrylic Charger Plate|275|style=rim color=black
579|Round Wood Charger Plate|200|style=rim color=walnut
580|Round Straw Charger Plate|360|style=rattan color=natural
581|Sun Shaped Straw Charger Plate|120|style=sun color=natural
582|Flower Shaped Straw Charger Plate|350|style=flower color=natural
583|White Acrylic Charger Plate With Decorative Rim|370|style=lace color=white
584|White Acrylic Vintage Charger Plate|440|style=baroque color=white
585|Rectangle Wood Platter|27|style=platter color=walnut
586|Plain Silver Acrylic Charger Plate|400|style=rim color=silver
587|Plain Gold Acrylic Charger Plate|400|style=rim color=gold
588|Gold Acrylic Charger Plate|330|style=beaded color=gold
589|Silver Acrylic Charger Plate|380|style=beaded color=silver
590|Wavy Gold Acrylic Charger Plate|580|style=wavy color=gold
591|Wavy Silver Acrylic Charger Plate|260|style=wavy color=silver
592|Gold Stainless Steel Charger Plate|250|style=rim color=gold
593|Silver Stainless Steel Charger Plate|390|style=rim color=silver
594|Gold Matte Stainless Steel Charger Plate|380|style=rim color=brushedgold
595|Silver Matte Stainless Steel Charger Plate|390|style=rim color=brushedsilver
@glass model=glass color=clear
610|Rough Diamond Glass Set|450|style=diamond set=1
611|Triangular Edge Glass Set|780|style=shell set=1
612|Embossed Floral Drinking Glass Set|360|style=crystal cut=floral set=1
613|Crystal Glass Set I|580|style=crystal set=1
614|Crystal Glass Set II|640|style=crystal cut=diamond set=1
615|Clear Ribbed Glass Cup - Long Stem|280|style=ribbed
616|Sherry Crystal Cup|420|style=crystal
617|Massena Crystal Cup|340|style=crystal cut=diamond
618|White Wine Glass||style=wine
619|Red Wine Glass||style=redwine
620|Champagne Glass||style=flute
621|Short Drink Glass||style=tumbler
622|Goblet Glass||style=goblet
623|Highball Glass||style=highball
624|Ice Textured Glass Cup|120|style=faceted
625|Cobalt Blue Cup|400|style=goblet color=cobalt
626|Dark Blue Cup|80|style=goblet color=navy
627|Titanium Cup|280|style=goblet color=smoke
628|Purple Glass Cup|360|style=goblet color=purple
629|Blue Glass Cup|400|style=goblet color=blue
630|Green Glass Cup|480|style=goblet color=green
631|Black Glass Cup|340|style=goblet color=black
632|Transparent Glass Cup|400|style=goblet
633|Light Green Glass Cup|560|style=goblet color=mint
634|Decorative Purple Glass Cup|450|style=vintage color=purple
635|Decorative Pink Glass Cup|370|style=vintage color=pink
636|Decorative Green Glass Cup|400|style=vintage color=green
637|Decorative Amber Glass Cup|410|style=vintage color=amber
638|Decorative Blue Glass Cup|400|style=vintage color=blue
639|Black Crystal Cup|320|style=crystal color=black
640|White Crystal Cup|280|style=crystal color=white
641|Purple Crystal Cup|360|style=crystal color=purple
642|Blue Crystal Cup|300|style=crystal color=blue
643|Green Crystal Cup|290|style=crystal color=green
644|Royal Blue Stemless Cup|200|style=stemless color=cobalt
645|Emerald Green Stemless Cup|200|style=stemless color=emerald
646|Fuchsia Stemless Cup|200|style=stemless color=fuchsia
647|Lavender Stemless Cup|200|style=stemless color=lilac
648|Silver Cup|800|style=goblet color=silver
649|Gold Cup|800|style=goblet color=gold
650|Ribbed Blue Glass Cup, Short Stem|400|style=ribbed color=blue
651|Ribbed Green Glass Cup, Short Stem|430|style=ribbed color=green
652|Ribbed Clear Glass Cup, Short Stem|400|style=ribbed
@bar model=bar
660|White Wood Oval or Circular Bar|1|style=ovalbar color=white w=5.85 d=3.85
661|Fluted Black Wood Oval OR Circular Bar|1|style=ovalbar color=black fluted=1 w=5.85 d=3.85
662|Fluted Mint Green Wood Oval OR Circular Bar|1|style=ovalbar color=jade fluted=1 w=5.85 d=3.85
663|Curved Fluted Teal Green Bar|1|style=longcurve color=teal fluted=1
664|Black Circular Bar|1|style=roundbar color=black
665|White Wood Curved Bar|4|style=curved color=white
666|White Wood Bar (modular)|1|style=modular color=white
667|Rectangle White Pallet Bar|1|style=pallet color=white
668|Rectangle Brown Pallet Bar|2|style=pallet color=walnut
669|Rectangle Full Mirror Bar|1|style=mirrorbar color=silver
680|Black Fluted DJ Booth|1|style=djfluted color=black
681|Ivory Fluted DJ Booth|2|style=djfluted color=ivory
682|Mint Green Fluted DJ Booth|1|style=djfluted color=jade
683|Teal Green Fluted DJ Booth|1|style=djfluted color=teal
@service
690|Round Shaped Small & Big White Plate||model=tableware style=round
691|Shell Shaped Small & Big White Plate||model=tableware style=shell
692|Square Shaped Small & Big White Plate||model=tableware style=square
693|Soup Bowl||model=tableware style=bowl
694|White Tea Cup||model=tableware style=tea
695|White Turkish Coffee Cup||model=tableware style=turkish
696|Silver Cutlery Set||model=tableware style=cutlery finish=silver
697|Gold Cutlery Set||model=tableware style=cutlery finish=gold
698|Napkin (White, Black, Off-White)||model=tableware style=napkin
699|Round Tablecloth||model=table shape=round base=drum finish=white top=white w=1.8 d=1.8 h=0.76 cloth=floor clothColor=ivory
700|Water Heater||model=urn style=heater
701|Water Dispenser||model=urn style=dispenser
702|Ouzi Chafing Dish||model=chafing style=ouzi
703|Rectangle Chafing Dish||model=chafing style=rect
704|Round Chafing Dish||model=chafing style=round
705|Soup Chafing Dish||model=chafing style=soup
@extras
710|Vintage Four Tier Bar Back Shelf|4|model=shelf finish=walnut
711|Bar Back Cabinet with Shelves|2|model=cabinet finish=walnut
712|White Wood Cabinet|1|model=cabinet finish=whitewood
713|White Wood Stairs|1|model=stairsdecor
714|Square Pyramidal Levels|1|model=cubes finish=walnut
715|Brown Wood Barrels|24|model=barrelset
716|Brown & Silver Bags Set|1|model=suitcases color=mixed
717|Brown Vintage Bags Set|3|model=suitcases color=brown
718|Silver Bags Set|1|model=suitcases color=silver
719|White Wood Cart|3|model=foodcart finish=whitewood style=flat
720|Brown Wood Cart|2|model=foodcart finish=walnut style=flat
721|Brown Wood Partition|3|model=partition
722|Cylindrical Piece Of Wood|30|model=slices
723|Barrier Tape With Gold Column|36|model=stanchions finish=gold w=2
724|Plain Cushions||model=cushions style=plain
725|Decorative Cushions||model=cushions style=deco
726|Sequin Cushions||model=cushions style=sequin
727|Linen Cushions||model=cushions style=linen
728|Black Square Gas Heater|10|model=gasheater style=square finish=black
729|White Square Gas Heater|7|model=gasheater style=square finish=white
730|Mushroom Gas Heater|4|model=gasheater style=mushroom
`;
