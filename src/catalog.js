export const products=[
['Vintage Beige Blazer','Blazers',1890,'Beige','Formal','Women','1591047139829-d91aecb6caea'],
['Golden Hour Earrings','Jewellery',490,'Gold','Elegant','Unisex','1535632066927-ab7c9ab60908'],
['Everyday Denim','Pants',1290,'Blue','Casual','Women','1542272604-787c3835535d'],
['Midnight Slip Dress','Dresses',1690,'Black','Elegant','Women','1539008835657-9e8e9680c956'],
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
].map(([name,category,price,color,style,gender,photo],i)=>({id:'p'+i,name,category,price,color,style,gender,image:'https://images.unsplash.com/photo-'+photo+'?w=850&q=85',stock:1,condition:'Excellent'}));
export const categories=['All','Blazers','Dresses','Trousers','Pants','Tops','Shirts','Jewellery','Accessories'];
export const styles=['Casual','Formal','Elegant','Vintage','Streetwear','Minimalist'];
export const money=n=>'Rs. '+Number(n).toLocaleString('en-PK');