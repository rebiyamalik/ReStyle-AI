// Initial inventory. Firestore overrides each product after its first reservation or admin update.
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

const productPhotos = {
  p0: { image: '/try-on/terracotta-bomber.jpg', name: 'Terracotta Bomber Jacket', category: 'Jackets', color: 'Brown', tryOnPhotoType: 'flat-lay' },
  p7: { image: '/try-on/cream-knit.jpg', tryOnPhotoType: 'flat-lay' },
  p8: { image: '/try-on/pale-blue-shirt.webp', name: 'Pale Blue Shirt & Tie', color: 'Blue', tryOnPhotoType: 'flat-lay' },
  p9: { image: '/try-on/blue-blazer.jpg', name: 'Blue Tailored Blazer', color: 'Blue', tryOnPhotoType: 'model' },
  p13: { image: '/try-on/leather-jacket.jpg', category: 'Jackets', tryOnPhotoType: 'flat-lay' }
};

export const products = existing.map(product => ({ ...product, ...productPhotos[product.id], displayImage: `/catalog/${product.id}.webp` }));

export function updateShowcaseProduct(product) {
  // Older browsers cached sample products with paths for files that were never shipped.
  if (product.pricePending && product.id?.startsWith('own-') && product.image?.startsWith('/products/')) return null;
  const old = existing.find(item => item.id === product.id);
  const update = productPhotos[product.id];
  if (!update || product.image !== old?.image || product.name !== old.name) return product;
  return { ...product, ...update };
}

export const categories=['All','Blazers','Dresses','Trousers','Pants','Tops','Shirts','Jewellery','Footwear','Accessories','Jackets'];
export const styles=['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist'];
export const money=n=>Number(n)>0?'Rs. '+Number(n).toLocaleString('en-PK'):'Price to be confirmed';
