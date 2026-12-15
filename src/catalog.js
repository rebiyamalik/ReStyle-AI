// Showcase catalogue. Prices for newly supplied photos require owner confirmation.
const existing=[
['Vintage Beige Blazer','Blazers',1890,'Beige','Formal','Women','1591047139829-d91aecb6caea'],
['Golden Hour Earrings','Jewellery',490,'Gold','Elegant','Unisex','1535632066927-ab7c9ab60908'],
['Everyday Denim','Pants',1290,'Blue','Casual','Women','1542272604-787c3835535d'],
null, // Former Midnight Slip Dress intentionally removed; retain stable product IDs.
['Leather Shoulder Bag','Accessories',1250,'Brown','Vintage','Unisex','1548036328-c9fa89d128fa'],
['Tailored Trousers','Trousers',990,'Black','Formal','Women','1594633312681-425c7b97ccd1'],
['Pearl Drop Necklace','Jewellery',650,'Gold','Elegant','Unisex','1611652022419-a9419f74343d'],
['Cream Knit Top','Tops',790,'Cream','Minimalist','Women','1434389677669-e08b4cac3105'],
['Old Money Shirt','Shirts',890,'White','Minimalist','Men','1598032895397-b9472444bf93'],
['Relaxed Mens Blazer','Blazers',2190,'Brown','Formal','Men','1594938298603-c8148c4dae35'],
['Classic Gold Watch','Accessories',1150,'Gold','Vintage','Unisex','1523275335684-37898b6baf30'],
['Sunday Summer Dress','Dresses',1490,'Pink','Casual','Women','1515372039744-b8f02a3ae446'],
['City Blue Jeans','Pants',1390,'Blue','Streetwear','Men','1542272604-787c3835535d'],
['The Leather Jacket','Blazers',2690,'Black','Streetwear','Unisex','1551028719-00167b16eac5'],
['Rose Gold Bracelet','Jewellery',590,'Gold','Elegant','Women','1573408301185-9146fe634ad0']
].map((x,i)=>x?{id:'p'+i,name:x[0],category:x[1],price:x[2],color:x[3],style:x[4],gender:x[5],image:'https://images.unsplash.com/photo-'+x[6]+'?w=850&q=85',stock:1,condition:'Excellent'}:null).filter(Boolean);

const ownerUploads=[
{ id:'own-mens-jeans',name:'Men’s Classic Blue Jeans',category:'Pants',gender:'Men',color:'Blue',style:'Casual',image:'/products/men-blue-jeans.webp',description:'Straight-leg blue denim photographed on a model.'},
{ id:'own-mens-jacket',name:'Men’s Charcoal Zip Jacket',category:'Blazers',gender:'Men',color:'Black',style:'Minimalist',image:'/products/men-charcoal-jacket.webp',description:'Charcoal outerwear photographed in an editorial outfit.'},
{ id:'own-kundan-set',name:'Gold Kundan Statement Jewellery',category:'Jewellery',gender:'Women',color:'Gold',style:'Elegant',image:'/products/kundan-statement-set.webp',description:'Gold-tone statement necklace and earrings.'},
{ id:'own-bridal-set',name:'Gold Bridal Jewellery Set',category:'Jewellery',gender:'Women',color:'Gold',style:'Formal',image:'/products/bridal-jewellery-set.webp',description:'Formal gold-tone jewellery set including earrings.'},
{ id:'own-wide-leg-denim',name:'Women’s Wide-Leg Denim Jeans',category:'Pants',gender:'Women',color:'Blue',style:'Streetwear',image:'/products/women-wide-leg-denim.webp',description:'Relaxed high-waist wide-leg jeans.'},
{ id:'own-embroidered-jeans',name:'Embroidered Wide-Leg Jeans',category:'Pants',gender:'Women',color:'Blue',style:'Casual',image:'/products/embroidered-wide-leg-jeans.webp',description:'Wide-leg denim featuring colourful embroidery.'},
{ id:'own-black-heels',name:'Black Patent Stiletto Heels',category:'Footwear',gender:'Women',color:'Black',style:'Elegant',image:'/products/black-patent-heels.webp',description:'Black glossy pointed-toe high heels.'},
{ id:'own-gold-heels',name:'Gold Metallic Stiletto Heels',category:'Footwear',gender:'Women',color:'Gold',style:'Elegant',image:'/products/gold-metallic-heels.webp',description:'Metallic gold pointed-toe high heels.'}
].map(p=>({...p,price:0,pricePending:true,stock:1,condition:'Price awaiting confirmation',sample:false}));

export const products=[...existing,...ownerUploads];
export const categories=['All','Blazers','Dresses','Trousers','Pants','Tops','Shirts','Jewellery','Footwear','Accessories'];
export const styles=['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist'];
export const money=n=>Number(n)>0?'Rs. '+Number(n).toLocaleString('en-PK'):'Price to be confirmed';
