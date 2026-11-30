import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from './shared';

const BICYCLE_MAIN_CATEGORY = {
    id: 'cat_bicicleta',
    name: {
        es: 'Bicicleta',
        en: 'Bicycle'
    },
    slug: 'bicicleta',
    description: {
        es: 'Llantas y cámaras Michelin de alto rendimiento para ruta, montaña, gravel, enduro y movilidad urbana.',
        en: 'High-performance Michelin bicycle tires and tubes for road, mountain, gravel, enduro, and city commuting.'
    },
    icon: '🚲',
    order: 5,
    active: true
};

const BICYCLE_SUBCATEGORIES = [
    {
        "id": "cat_bici_ruta",
        "slug": "bici-ruta",
        "icon": "🚴",
        "es": "Ruta",
        "en": "Road"
    },
    {
        "id": "cat_bici_urbana",
        "slug": "bici-urbana",
        "icon": "🏙️",
        "es": "Urbana / Ciudad",
        "en": "City / Urban"
    },
    {
        "id": "cat_bici_enduro",
        "slug": "bici-enduro",
        "icon": "🚵",
        "es": "Enduro / Downhill",
        "en": "Enduro / Downhill"
    },
    {
        "id": "cat_bici_camara",
        "slug": "bici-camara",
        "icon": "⭕",
        "es": "Cámara",
        "en": "Inner Tubes"
    },
    {
        "id": "cat_bici_allmountain",
        "slug": "bici-allmountain",
        "icon": "🏔️",
        "es": "All Mountain",
        "en": "All Mountain"
    },
    {
        "id": "cat_bici_emtb",
        "slug": "bici-emtb",
        "icon": "⚡",
        "es": "E-MTB / Montaña Eléctrica",
        "en": "E-MTB"
    },
    {
        "id": "cat_bici_mtb",
        "slug": "bici-mtb",
        "icon": "🌲",
        "es": "Montaña / MTB",
        "en": "Mountain / MTB"
    },
    {
        "id": "cat_bici_xc",
        "slug": "bici-xc",
        "icon": "🏁",
        "es": "Cross Country (XC)",
        "en": "Cross Country (XC)"
    },
    {
        "id": "cat_bici_gravel",
        "slug": "bici-gravel",
        "icon": "🌾",
        "es": "Gravel",
        "en": "Gravel"
    },
    {
        "id": "cat_bici_tubular",
        "slug": "bici-tubular",
        "icon": "🏆",
        "es": "Ruta / Tubular",
        "en": "Tubular Road"
    }
];

const MICHELIN_BICYCLE_PRODUCTS = [
    {
        "id": "prod_bici_75096",
        "sku": "75096",
        "name": {
            "es": "Michelin Airstop – 700 x 18-23C, válvula 52 mm",
            "en": "Michelin Airstop – 700 x 18-23C, válvula 52 mm"
        },
        "slug": "michelin-michelin-airstop-700-x-18-23c-valvula-52-mm-75096",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 282,
        "compareAtPrice": 331,
        "costPrice": 183,
        "averageCost": 183,
        "totalInventoryValue": 133956,
        "stockQuantity": 732,
        "availableStock": 732,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 732,
                "reserved": 0,
                "available": 732
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/075096_Michelin Airstop A1_700X18-25C.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara para bicicleta de ruta 700C, ideal para uso deportivo y recorridos diarios.",
            "en": "Michelin 700C inner tube, ideal for sport riding and everyday use."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "18–23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528700750966",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": true,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "700c"
        ]
    },
    {
        "id": "prod_bici_226243",
        "sku": "226243",
        "name": {
            "es": "Michelin Wild Enduro Rear – 29 x 2.40",
            "en": "Michelin Wild Enduro Rear – 29 x 2.40"
        },
        "slug": "michelin-michelin-wild-enduro-rear-29-x-2-40-226243",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1121,
        "compareAtPrice": 1601,
        "costPrice": 729,
        "averageCost": 729,
        "totalInventoryValue": 516132,
        "stockQuantity": 708,
        "availableStock": 708,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 708,
                "reserved": 0,
                "available": 708
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_2.jpg", "/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_3.jpg", "/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_4.jpg", "/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_5.jpg"]
        },
        "description": {
            "es": "Llanta trasera para Enduro, ideal para terrenos técnicos y descensos. Ofrece excelente agarre, tracción y control.",
            "en": "Rear Enduro tire, ideal for technical terrain and downhill riding. Provides excellent grip, traction and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528702262436",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": true,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_146404",
        "sku": "146404",
        "name": {
            "es": "Michelin Power All Season – 700 x 25C",
            "en": "Michelin Power All Season – 700 x 25C"
        },
        "slug": "michelin-michelin-power-all-season-700-x-25c-146404",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 984,
        "compareAtPrice": 1367,
        "costPrice": 640,
        "averageCost": 640,
        "totalInventoryValue": 373120,
        "stockQuantity": 583,
        "availableStock": 583,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 583,
                "reserved": 0,
                "available": 583
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/146404_700x25C_POWER All Season BLK TS V2_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/146404_700x25C_ POWER All Season BLK TS V2_3.jpg", "/assets/images/products/bicicleta/146404_700x25C_POWER All Season BLK TS V2_2.jpg", "/assets/images/products/bicicleta/146404_700x25C_POWER All Season BLK TS V2_4.jpg", "/assets/images/products/bicicleta/146404_700x25C_POWER All Season BLK TS V2_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta ideal para diferentes condiciones de uso. Ofrece buen rendimiento y confianza durante tus recorridos.",
            "en": "Road tire designed for different conditions. Provides good performance and confidence on your rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528701464046",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": true,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_900560",
        "sku": "900560",
        "name": {
            "es": "Michelin Force AM2 – 29 x 2.60",
            "en": "Michelin Force AM2 – 29 x 2.60"
        },
        "slug": "michelin-michelin-force-am2-29-x-2-60-900560",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_allmountain",
        "productType": "tire",
        "price": 1268,
        "compareAtPrice": 1812,
        "costPrice": 824,
        "averageCost": 824,
        "totalInventoryValue": 380688,
        "stockQuantity": 462,
        "availableStock": 462,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 462,
                "reserved": 0,
                "available": 462
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/900560_ 29X2.60_FORCE AM2_CL TS TLR_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/900560_ 29X2.60_FORCE AM2_CL TS TLR_2.jpg", "/assets/images/products/bicicleta/900560_ 29X2.60_FORCE AM2_CL TS TLR_3.jpg", "/assets/images/products/bicicleta/900560_ 29X2.60_FORCE AM2_CL TS TLR_4.jpg", "/assets/images/products/bicicleta/900560_ 29X2.60_FORCE AM2_CL TS TLR_5.jpg"]
        },
        "description": {
            "es": "Llanta All Mountain ideal para terrenos mixtos. Ofrece un excelente equilibrio entre velocidad, agarre y control.",
            "en": "All Mountain tire ideal for mixed terrain. Offers an excellent balance of speed, grip and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.60\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528709005609",
            "classification": "All Mountain"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-allmountain",
            "r29"
        ]
    },
    {
        "id": "prod_bici_661840",
        "sku": "661840",
        "name": {
            "es": "Michelin Wild Enduro Rear – 29 x 2.40",
            "en": "Michelin Wild Enduro Rear – 29 x 2.40"
        },
        "slug": "michelin-michelin-wild-enduro-rear-29-x-2-40-661840",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1288,
        "compareAtPrice": 1839,
        "costPrice": 837,
        "averageCost": 837,
        "totalInventoryValue": 359910,
        "stockQuantity": 430,
        "availableStock": 430,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 430,
                "reserved": 0,
                "available": 430
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/661840_29X2.40 WILD ENDURO REAR_RL_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/661840_29X2.40 WILD ENDURO REAR_RL_2.jpg", "/assets/images/products/bicicleta/661840_29X2.40 WILD ENDURO REAR_RL_3.jpg", "/assets/images/products/bicicleta/661840_29X2.40 WILD ENDURO REAR_RL_4.jpg", "/assets/images/products/bicicleta/661840_29X2.40 WILD ENDURO REAR_RL_5.jpg"]
        },
        "description": {
            "es": "Llanta trasera para Enduro, ideal para terrenos exigentes y conducción técnica. Ofrece excelente tracción y control.",
            "en": "Rear Enduro tire, ideal for demanding terrain and technical riding. Provides excellent traction and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528706618406",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_299585",
        "sku": "299585",
        "name": {
            "es": "Michelin DH22 – 29 x 2.40",
            "en": "Michelin DH22 – 29 x 2.40"
        },
        "slug": "michelin-michelin-dh22-29-x-2-40-299585",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1305,
        "compareAtPrice": 1864,
        "costPrice": 848,
        "averageCost": 848,
        "totalInventoryValue": 348528,
        "stockQuantity": 411,
        "availableStock": 411,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 411,
                "reserved": 0,
                "available": 411
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/299585_29X2.40_DH 22 TLR_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/299585_29X2.40_DH 22 TLR_2.jpg", "/assets/images/products/bicicleta/299585_29X2.40_DH 22 TLR_3.jpg", "/assets/images/products/bicicleta/299585_29X2.40_DH 22 TLR_4.jpg", "/assets/images/products/bicicleta/299585_29X2.40_DH 22 TLR_5.jpg"]
        },
        "description": {
            "es": "Llanta para Downhill, ideal para descensos y terrenos exigentes. Ofrece agarre, estabilidad y control.",
            "en": "Downhill tire, ideal for demanding descents and terrain. Provides grip, stability and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528702995853",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": true,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_937877",
        "sku": "937877",
        "name": {
            "es": "Michelin Power Cup – 700 x 28C",
            "en": "Michelin Power Cup – 700 x 28C"
        },
        "slug": "michelin-michelin-power-cup-700-x-28c-937877",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 994,
        "compareAtPrice": 1381,
        "costPrice": 646,
        "averageCost": 646,
        "totalInventoryValue": 240312,
        "stockQuantity": 372,
        "availableStock": 372,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 372,
                "reserved": 0,
                "available": 372
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/937877_Power Cup_700X28C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta de alto rendimiento, ideal para entrenamientos y competencias. Diseñada para ofrecer velocidad y eficiencia.",
            "en": "High-performance road tire, ideal for training and racing. Designed for speed and efficiency."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "28 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528709378772",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_179275",
        "sku": "179275",
        "name": {
            "es": "Michelin DH34 – 29 x 2.40",
            "en": "Michelin DH34 – 29 x 2.40"
        },
        "slug": "michelin-michelin-dh34-29-x-2-40-179275",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1257,
        "compareAtPrice": 1795,
        "costPrice": 817,
        "averageCost": 817,
        "totalInventoryValue": 280231,
        "stockQuantity": 343,
        "availableStock": 343,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 343,
                "reserved": 0,
                "available": 343
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/179275_29X2.40_DH34_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/179275_29X2.40_DH34_2.jpg", "/assets/images/products/bicicleta/179275_29X2.40_DH34_3.jpg", "/assets/images/products/bicicleta/179275_29X2.40_DH34_4.jpg", "/assets/images/products/bicicleta/179275_29X2.40_DH34_5.jpg"]
        },
        "description": {
            "es": "Llanta para Downhill de alto rendimiento, ideal para descensos exigentes donde el control y la estabilidad son importantes.",
            "en": "High-performance Downhill tire, ideal for demanding descents where control and stability matter."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528701792750",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_686494",
        "sku": "686494",
        "name": {
            "es": "Michelin Dynamic Sport – 700 x 28C",
            "en": "Michelin Dynamic Sport – 700 x 28C"
        },
        "slug": "michelin-michelin-dynamic-sport-700-x-28c-686494",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 447,
        "compareAtPrice": 558,
        "costPrice": 291,
        "averageCost": 291,
        "totalInventoryValue": 88173,
        "stockQuantity": 303,
        "availableStock": 303,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 303,
                "reserved": 0,
                "available": 303
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/686494_Dynamic Sport White_700X28C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/686494_Dynamic Sport White_700X28C_2.jpg", "/assets/images/products/bicicleta/686494_Dynamic Sport White_700X28C_3.jpg", "/assets/images/products/bicicleta/686494_Dynamic Sport White_700X28C_4.jpg", "/assets/images/products/bicicleta/686494_Dynamic Sport White_700X28C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta ideal para entrenamiento y uso deportivo. Ofrece un buen equilibrio entre rendimiento y durabilidad.",
            "en": "Road tire ideal for training and sport riding. Offers a good balance of performance and durability."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "28 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528706864940",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_475741",
        "sku": "475741",
        "name": {
            "es": "Michelin Wild Enduro Front – 29 x 2.40",
            "en": "Michelin Wild Enduro Front – 29 x 2.40"
        },
        "slug": "michelin-michelin-wild-enduro-front-29-x-2-40-475741",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1312,
        "compareAtPrice": 1875,
        "costPrice": 853,
        "averageCost": 853,
        "totalInventoryValue": 245664,
        "stockQuantity": 288,
        "availableStock": 288,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 288,
                "reserved": 0,
                "available": 288
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/475741_Wild Enduro Front_RL_29X2.40_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/475741_Wild Enduro Front_RL_29X2.40_2.jpg", "/assets/images/products/bicicleta/475741_Wild Enduro Front_RL_29X2.40_3.jpg", "/assets/images/products/bicicleta/475741_Wild Enduro Front_RL_29X2.40_4.jpg", "/assets/images/products/bicicleta/475741_Wild Enduro Front_RL_29X2.40_5.jpg"]
        },
        "description": {
            "es": "Llanta delantera para Enduro con excelente agarre y control. Ideal para curvas, descensos y terrenos técnicos.",
            "en": "Front Enduro tire with excellent grip and control. Ideal for corners, downhill riding and technical terrain."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528704757411",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_17605",
        "sku": "17605",
        "name": {
            "es": "Michelin Power Road – 700 x 25C",
            "en": "Michelin Power Road – 700 x 25C"
        },
        "slug": "michelin-michelin-power-road-700-x-25c-17605",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 782,
        "compareAtPrice": 1086,
        "costPrice": 508,
        "averageCost": 508,
        "totalInventoryValue": 142240,
        "stockQuantity": 280,
        "availableStock": 280,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 280,
                "reserved": 0,
                "available": 280
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/017605_Power Road_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta versátil, ideal para entrenamientos y recorridos largos. Combina rendimiento, rodamiento y durabilidad.",
            "en": "Versatile road tire, ideal for training and long rides. Combines performance, rolling efficiency and durability."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528700176056",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_920623",
        "sku": "920623",
        "name": {
            "es": "Michelin E-Wild Front – 29 x 2.60",
            "en": "Michelin E-Wild Front – 29 x 2.60"
        },
        "slug": "michelin-michelin-e-wild-front-29-x-2-60-920623",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_emtb",
        "productType": "tire",
        "price": 1167,
        "compareAtPrice": 1667,
        "costPrice": 759,
        "averageCost": 759,
        "totalInventoryValue": 210243,
        "stockQuantity": 277,
        "availableStock": 277,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 277,
                "reserved": 0,
                "available": 277
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/920623_E-Wild Front CL_29X2.60_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/920623_E-Wild Front CL_29X2.60_2.jpg", "/assets/images/products/bicicleta/920623_E-Wild Front CL_29X2.60_3.jpg", "/assets/images/products/bicicleta/920623_E-Wild Front CL_29X2.60_4.jpg", "/assets/images/products/bicicleta/920623_E-Wild Front CL_29X2.60_5.jpg"]
        },
        "description": {
            "es": "Llanta delantera para bicicletas eléctricas de montaña. Ideal para terrenos exigentes y recorridos técnicos.",
            "en": "Front tire for electric mountain bikes. Ideal for demanding terrain and technical trails."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.60\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528709206235",
            "classification": "E-MTB / Montaña Eléctrica"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-emtb",
            "r29"
        ]
    },
    {
        "id": "prod_bici_518732",
        "sku": "518732",
        "name": {
            "es": "Michelin Pro 4 – 700 x 28C",
            "en": "Michelin Pro 4 – 700 x 28C"
        },
        "slug": "michelin-michelin-pro-4-700-x-28c-518732",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 932,
        "compareAtPrice": 1295,
        "costPrice": 606,
        "averageCost": 606,
        "totalInventoryValue": 158166,
        "stockQuantity": 261,
        "availableStock": 261,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 261,
                "reserved": 0,
                "available": 261
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/518732_Pro 4 Endurance_700X28C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/518732_Pro 4 Endurance_700X28C_2.jpg", "/assets/images/products/bicicleta/518732_Pro 4 Endurance_700X28C_3.jpg", "/assets/images/products/bicicleta/518732_Pro 4 Endurance_700X28C_4.jpg", "/assets/images/products/bicicleta/518732_Pro 4 Endurance_700X28C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta deportiva, ideal para quienes buscan buen rendimiento, agarre y protección en sus recorridos.",
            "en": "Sport road tire, ideal for riders looking for good performance, grip and protection."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "28 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528705187323",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_139577",
        "sku": "139577",
        "name": {
            "es": "Michelin Wild Enduro Front – 29 x 2.40",
            "en": "Michelin Wild Enduro Front – 29 x 2.40"
        },
        "slug": "michelin-michelin-wild-enduro-front-29-x-2-40-139577",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1114,
        "compareAtPrice": 1592,
        "costPrice": 724,
        "averageCost": 724,
        "totalInventoryValue": 150592,
        "stockQuantity": 208,
        "availableStock": 208,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 208,
                "reserved": 0,
                "available": 208
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/139577_29X2.40_Wild Enduro Front_GumX_CL_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/139577_29X2.40_Wild Enduro Front_GumX_CL_2.jpg", "/assets/images/products/bicicleta/139577_29X2.40_Wild Enduro Front_GumX_CL_3.jpg", "/assets/images/products/bicicleta/139577_29X2.40_Wild Enduro Front_GumX_CL_4.jpg", "/assets/images/products/bicicleta/139577_29X2.40_Wild Enduro Front_GumX_CL_5.jpg"]
        },
        "description": {
            "es": "Llanta delantera para Enduro, ideal para terrenos técnicos y descensos. Ofrece agarre y control.",
            "en": "Front Enduro tire, ideal for technical terrain and downhill riding. Provides grip and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528701395777",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_920622",
        "sku": "920622",
        "name": {
            "es": "Michelin E-Wild Rear – 29 x 2.60",
            "en": "Michelin E-Wild Rear – 29 x 2.60"
        },
        "slug": "michelin-michelin-e-wild-rear-29-x-2-60-920622",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_emtb",
        "productType": "tire",
        "price": 1160,
        "compareAtPrice": 1657,
        "costPrice": 754,
        "averageCost": 754,
        "totalInventoryValue": 142506,
        "stockQuantity": 189,
        "availableStock": 189,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 189,
                "reserved": 0,
                "available": 189
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_2.jpg", "/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_3.jpg", "/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_4.jpg", "/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_5.jpg"]
        },
        "description": {
            "es": "Llanta trasera para E-MTB, diseñada para ofrecer tracción y resistencia en senderos y terrenos técnicos.",
            "en": "Rear E-MTB tire designed to provide traction and durability on trails and technical terrain."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.60\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528709206228",
            "classification": "E-MTB / Montaña Eléctrica"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-emtb",
            "r29"
        ]
    },
    {
        "id": "prod_bici_293468",
        "sku": "293468",
        "name": {
            "es": "Michelin AirComp – 700 x 22-23C, válvula 60 mm",
            "en": "Michelin AirComp – 700 x 22-23C, válvula 60 mm"
        },
        "slug": "michelin-michelin-aircomp-700-x-22-23c-valvula-60-mm-293468",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 491,
        "compareAtPrice": 614,
        "costPrice": 319,
        "averageCost": 319,
        "totalInventoryValue": 50721,
        "stockQuantity": 159,
        "availableStock": 159,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 159,
                "reserved": 0,
                "available": 159
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/293468_Michelin Aircomp_700X22-23C 60mm.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara ligera para bicicleta de ruta, ideal para uso deportivo y competencias.",
            "en": "Lightweight road bike inner tube, ideal for sport riding and racing."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "22–23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528702934685",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "700c"
        ]
    },
    {
        "id": "prod_bici_100002",
        "sku": "100002",
        "name": {
            "es": "Michelin AirComp – R26",
            "en": "Michelin AirComp – R26"
        },
        "slug": "michelin-michelin-aircomp-r26-100002",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 270000,
        "stockQuantity": 150,
        "availableStock": 150,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 150,
                "reserved": 0,
                "available": 150
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/293468_Michelin Aircomp_700X22-23C 60mm.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara ligera para bicicleta rodada 26, ideal para uso deportivo y recreativo.",
            "en": "Lightweight 26-inch inner tube, ideal for sport and recreational riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "—",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528701000022",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "r26"
        ]
    },
    {
        "id": "prod_bici_447546",
        "sku": "447546",
        "name": {
            "es": "Michelin Pro 4 – 700 x 25C",
            "en": "Michelin Pro 4 – 700 x 25C"
        },
        "slug": "michelin-michelin-pro-4-700-x-25c-447546",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 1050,
        "compareAtPrice": 1458,
        "costPrice": 682,
        "averageCost": 682,
        "totalInventoryValue": 100936,
        "stockQuantity": 148,
        "availableStock": 148,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 148,
                "reserved": 0,
                "available": 148
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/447546_Pro 4 Service Course_700X25C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/447546_Pro 4 Service Course_700X25C_2.jpg", "/assets/images/products/bicicleta/447546_Pro 4 Service Course_700X25C_3.jpg", "/assets/images/products/bicicleta/447546_Pro 4 Service Course_700X25C_4.jpg", "/assets/images/products/bicicleta/447546_Pro 4 Service Course_700X25C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta deportiva, ideal para entrenamiento y recorridos donde buscas buen agarre y rendimiento.",
            "en": "Sport road tire, ideal for training and rides where grip and performance are important."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528704475469",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_396813",
        "sku": "396813",
        "name": {
            "es": "Michelin City J – R24 x 1.75",
            "en": "Michelin City J – R24 x 1.75"
        },
        "slug": "michelin-michelin-city-j-r24-x-1-75-396813",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 386,
        "compareAtPrice": 482,
        "costPrice": 251,
        "averageCost": 251,
        "totalInventoryValue": 34136,
        "stockQuantity": 136,
        "availableStock": 136,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 136,
                "reserved": 0,
                "available": 136
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/396813_24x1.75_City J_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/396813_24x1.75_City J_2.jpg", "/assets/images/products/bicicleta/396813_24x1.75_City J_3.jpg"]
        },
        "description": {
            "es": "Llanta urbana para bicicletas juveniles, ideal para recorridos diarios y uso recreativo.",
            "en": "Urban tire for youth bicycles, ideal for everyday riding and recreational use."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.75\"",
            "diameter": "R24",
            "tubeless": false,
            "ean": "3528703968139",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r24"
        ]
    },
    {
        "id": "prod_bici_705347",
        "sku": "705347",
        "name": {
            "es": "Michelin Dynamic Classic – 700 x 32C",
            "en": "Michelin Dynamic Classic – 700 x 32C"
        },
        "slug": "michelin-michelin-dynamic-classic-700-x-32c-705347",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 554,
        "compareAtPrice": 693,
        "costPrice": 360,
        "averageCost": 360,
        "totalInventoryValue": 46440,
        "stockQuantity": 129,
        "availableStock": 129,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 129,
                "reserved": 0,
                "available": 129
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/705347_Dynamic Classic_700X32C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/705347_Dynamic Classic_700X32C_2.jpg", "/assets/images/products/bicicleta/705347_Dynamic Classic_700X32C_3.jpg", "/assets/images/products/bicicleta/705347_Dynamic Classic_700X32C_4.jpg", "/assets/images/products/bicicleta/705347_Dynamic Classic_700X32C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta con estilo clásico, ideal para uso recreativo, entrenamiento y recorridos urbanos.",
            "en": "Classic-style road tire, ideal for recreational riding, training and urban use."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "32 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528707053473",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_146938",
        "sku": "146938",
        "name": {
            "es": "Michelin Power Time Trial – 700 x 25C",
            "en": "Michelin Power Time Trial – 700 x 25C"
        },
        "slug": "michelin-michelin-power-time-trial-700-x-25c-146938",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 1302,
        "compareAtPrice": 1808,
        "costPrice": 846,
        "averageCost": 846,
        "totalInventoryValue": 106596,
        "stockQuantity": 126,
        "availableStock": 126,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 126,
                "reserved": 0,
                "available": 126
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/146938_Power Time Trial_700X25C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/146938_Power Time Trial_700X25C_2.jpg", "/assets/images/products/bicicleta/146938_Power Time Trial_700X25C_3.jpg", "/assets/images/products/bicicleta/146938_Power Time Trial_700X25C_4.jpg", "/assets/images/products/bicicleta/146938_Power Time Trial_700X25C_5.jpg"]
        },
        "description": {
            "es": "Llanta especializada para contrarreloj, ideal para ciclistas que buscan velocidad y eficiencia.",
            "en": "Time-trial tire, ideal for cyclists looking for speed and efficiency."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528701469386",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_124624",
        "sku": "124624",
        "name": {
            "es": "Michelin World Tour – R26 x 1 1/2",
            "en": "Michelin World Tour – R26 x 1 1/2"
        },
        "slug": "michelin-michelin-world-tour-r26-x-1-1-2-124624",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 391,
        "compareAtPrice": 489,
        "costPrice": 254,
        "averageCost": 254,
        "totalInventoryValue": 31496,
        "stockQuantity": 124,
        "availableStock": 124,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 124,
                "reserved": 0,
                "available": 124
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/124624_World Tour_26X1 0.5_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de turismo y ciudad, ideal para bicicletas clásicas y recorridos cotidianos.",
            "en": "Touring and urban tire, ideal for classic bicycles and everyday rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1 1/2\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528701246246",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r26"
        ]
    },
    {
        "id": "prod_bici_4185",
        "sku": "4185",
        "name": {
            "es": "Michelin Airstop – R26 x 1.85-2.40",
            "en": "Michelin Airstop – R26 x 1.85-2.40"
        },
        "slug": "michelin-michelin-airstop-r26-x-1-85-2-40-4185",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 299,
        "compareAtPrice": 374,
        "costPrice": 194,
        "averageCost": 194,
        "totalInventoryValue": 22892,
        "stockQuantity": 118,
        "availableStock": 118,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 118,
                "reserved": 0,
                "available": 118
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/004185_Michelin Airstop C4_26X1.85-2.40.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara para bicicleta rodada 26, compatible con diferentes medidas MTB y urbanas.",
            "en": "26-inch inner tube compatible with various MTB and urban tire sizes."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.85–2.40\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528700041859",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "r26"
        ]
    },
    {
        "id": "prod_bici_393350",
        "sku": "393350",
        "name": {
            "es": "Michelin Pro 4 – 700 x 23C",
            "en": "Michelin Pro 4 – 700 x 23C"
        },
        "slug": "michelin-michelin-pro-4-700-x-23c-393350",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 897,
        "compareAtPrice": 1196,
        "costPrice": 583,
        "averageCost": 583,
        "totalInventoryValue": 56551,
        "stockQuantity": 97,
        "availableStock": 97,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 97,
                "reserved": 0,
                "available": 97
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_2.jpg", "/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_3.jpg", "/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_4.jpg", "/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta deportiva, ideal para ciclistas que buscan velocidad, agarre y respuesta.",
            "en": "Sport road tire, ideal for cyclists looking for speed, grip and responsiveness."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528703933502",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_214296",
        "sku": "214296",
        "name": {
            "es": "Michelin Mud Enduro – R29 x 2.25",
            "en": "Michelin Mud Enduro – R29 x 2.25"
        },
        "slug": "michelin-michelin-mud-enduro-r29-x-2-25-214296",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1239,
        "compareAtPrice": 1721,
        "costPrice": 805,
        "averageCost": 805,
        "totalInventoryValue": 73255,
        "stockQuantity": 91,
        "availableStock": 91,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 91,
                "reserved": 0,
                "available": 91
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/214296_Mud Enduro_29X2.25_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/214296_Mud Enduro_29X2.25_2.jpg", "/assets/images/products/bicicleta/214296_Mud Enduro_29X2.25_3.jpg", "/assets/images/products/bicicleta/214296_Mud Enduro_29X2.25_4.jpg", "/assets/images/products/bicicleta/214296_Mud Enduro_29X2.25_5.jpg"]
        },
        "description": {
            "es": "Llanta Enduro para terrenos húmedos y con barro, ideal para mejorar la tracción y el control.",
            "en": "Enduro tire for wet and muddy terrain, ideal for improved traction and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.25\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528702142967",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r29"
        ]
    },
    {
        "id": "prod_bici_688031",
        "sku": "688031",
        "name": {
            "es": "Michelin Airstop – R27.5 x 2.45-3.00",
            "en": "Michelin Airstop – R27.5 x 2.45-3.00"
        },
        "slug": "michelin-michelin-airstop-r27-5-x-2-45-3-00-688031",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 327,
        "compareAtPrice": 409,
        "costPrice": 213,
        "averageCost": 213,
        "totalInventoryValue": 17040,
        "stockQuantity": 80,
        "availableStock": 80,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 80,
                "reserved": 0,
                "available": 80
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/688031_Michelin Airstop B6_27.5X2.45-3.00.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara para MTB rodada 27.5, ideal para llantas de mayor volumen y recorridos de montaña.",
            "en": "27.5-inch MTB inner tube, ideal for high-volume tires and mountain riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.45–3.00\"",
            "diameter": "R27.5",
            "tubeless": false,
            "ean": "3528706880315",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "r27.5"
        ]
    },
    {
        "id": "prod_bici_575886",
        "sku": "575886",
        "name": {
            "es": "Michelin Country J – R24 x 1.75",
            "en": "Michelin Country J – R24 x 1.75"
        },
        "slug": "michelin-michelin-country-j-r24-x-1-75-575886",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 453,
        "compareAtPrice": 567,
        "costPrice": 294,
        "averageCost": 294,
        "totalInventoryValue": 20286,
        "stockQuantity": 69,
        "availableStock": 69,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 69,
                "reserved": 0,
                "available": 69
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/575886_Country J_24X1.75_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/575886_Country J_24X1.75_2.jpg"]
        },
        "description": {
            "es": "Llanta urbana y juvenil, ideal para uso cotidiano, recreativo y recorridos en ciudad.",
            "en": "Urban and youth tire, ideal for everyday, recreational and city riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.75\"",
            "diameter": "R24",
            "tubeless": false,
            "ean": "3528705758868",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r24"
        ]
    },
    {
        "id": "prod_bici_124619",
        "sku": "124619",
        "name": {
            "es": "Michelin World Tour Classic – R26 x 1 1/2",
            "en": "Michelin World Tour Classic – R26 x 1 1/2"
        },
        "slug": "michelin-michelin-world-tour-classic-r26-x-1-1-2-124619",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 371,
        "compareAtPrice": 463,
        "costPrice": 241,
        "averageCost": 241,
        "totalInventoryValue": 11086,
        "stockQuantity": 46,
        "availableStock": 46,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 46,
                "reserved": 0,
                "available": 46
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/124619_World Tour Classic_R26X1.5_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de turismo y ciudad con estilo clásico, ideal para bicicletas tradicionales.",
            "en": "Classic touring and urban tire, ideal for traditional bicycles."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1 1/2\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528701246192",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r26"
        ]
    },
    {
        "id": "prod_bici_569036",
        "sku": "569036",
        "name": {
            "es": "Michelin Mud Enduro – R27.5 x 2.25",
            "en": "Michelin Mud Enduro – R27.5 x 2.25"
        },
        "slug": "michelin-michelin-mud-enduro-r27-5-x-2-25-569036",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 1273,
        "compareAtPrice": 1698,
        "costPrice": 827,
        "averageCost": 827,
        "totalInventoryValue": 31426,
        "stockQuantity": 38,
        "availableStock": 38,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 38,
                "reserved": 0,
                "available": 38
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/569036_Mud Enduro_27.5X2.25_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/569036_Mud Enduro_27.5X2.25_2.jpg", "/assets/images/products/bicicleta/569036_Mud Enduro_27.5X2.25_3.jpg", "/assets/images/products/bicicleta/569036_Mud Enduro_27.5X2.25_4.jpg", "/assets/images/products/bicicleta/569036_Mud Enduro_27.5X2.25_5.jpg"]
        },
        "description": {
            "es": "Llanta Enduro para terrenos blandos y con barro, ideal para obtener buen agarre y control.",
            "en": "Enduro tire for soft and muddy terrain, ideal for good grip and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.25\"",
            "diameter": "R27.5",
            "tubeless": true,
            "ean": "3528705690366",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r27.5"
        ]
    },
    {
        "id": "prod_bici_830183",
        "sku": "830183",
        "name": {
            "es": "Michelin Protek Max – 700C",
            "en": "Michelin Protek Max – 700C"
        },
        "slug": "michelin-michelin-protek-max-700c-830183",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 325,
        "compareAtPrice": 406,
        "costPrice": 211,
        "averageCost": 211,
        "totalInventoryValue": 5275,
        "stockQuantity": 25,
        "availableStock": 25,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 25,
                "reserved": 0,
                "available": 25
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/830183_Michelin Protek Max A3_700X32-42C.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara 700C ideal para uso urbano y deportivo, pensada para ofrecer mayor confianza durante tus recorridos.",
            "en": "700C inner tube ideal for urban and sport riding, designed for added confidence."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "—",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528708301832",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "700c"
        ]
    },
    {
        "id": "prod_bici_259527",
        "sku": "259527",
        "name": {
            "es": "Michelin Protek Max – R26 x 2.20",
            "en": "Michelin Protek Max – R26 x 2.20"
        },
        "slug": "michelin-michelin-protek-max-r26-x-2-20-259527",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 837,
        "compareAtPrice": 1115,
        "costPrice": 544,
        "averageCost": 544,
        "totalInventoryValue": 12512,
        "stockQuantity": 23,
        "availableStock": 23,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 23,
                "reserved": 0,
                "available": 23
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/259527_Protek Max_26X2.20_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/259527_Protek Max_26X2.20_2.jpg", "/assets/images/products/bicicleta/259527_Protek Max_26X2.20_3.jpg", "/assets/images/products/bicicleta/259527_Protek Max_26X2.20_4.jpg", "/assets/images/products/bicicleta/259527_Protek Max_26X2.20_5.jpg"]
        },
        "description": {
            "es": "Llanta urbana y de trekking, ideal para recorridos diarios y ciclistas que buscan mayor protección.",
            "en": "Urban and trekking tire, ideal for everyday riding and cyclists looking for added protection."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.20\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528702595275",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r26"
        ]
    },
    {
        "id": "prod_bici_697424",
        "sku": "697424",
        "name": {
            "es": "Michelin Country J – R16 x 1.75",
            "en": "Michelin Country J – R16 x 1.75"
        },
        "slug": "michelin-michelin-country-j-r16-x-1-75-697424",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 424,
        "compareAtPrice": 531,
        "costPrice": 276,
        "averageCost": 276,
        "totalInventoryValue": 5796,
        "stockQuantity": 21,
        "availableStock": 21,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 21,
                "reserved": 0,
                "available": 21
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/697424_Country J_16X1.75_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/697424_Country J_16X1.75_2.jpg"]
        },
        "description": {
            "es": "Llanta para bicicleta infantil o juvenil, ideal para uso urbano y recreativo.",
            "en": "Tire for children's or youth bicycles, ideal for urban and recreational riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.75\"",
            "diameter": "R16",
            "tubeless": false,
            "ean": "3528706974243",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r16"
        ]
    },
    {
        "id": "prod_bici_245107",
        "sku": "245107",
        "name": {
            "es": "Michelin Dynamic Sport – 700 x 23C",
            "en": "Michelin Dynamic Sport – 700 x 23C"
        },
        "slug": "michelin-michelin-dynamic-sport-700-x-23c-245107",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 444,
        "compareAtPrice": 555,
        "costPrice": 289,
        "averageCost": 289,
        "totalInventoryValue": 5780,
        "stockQuantity": 20,
        "availableStock": 20,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 20,
                "reserved": 0,
                "available": 20
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/245107_Dynamic Sport_700X23C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/245107_Dynamic Sport_700X23C_2.jpg", "/assets/images/products/bicicleta/245107_Dynamic Sport_700X23C_3.jpg", "/assets/images/products/bicicleta/245107_Dynamic Sport_700X23C_4.jpg", "/assets/images/products/bicicleta/245107_Dynamic Sport_700X23C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta para entrenamiento y uso deportivo, ideal para recorridos cotidianos y de ejercicio.",
            "en": "Road tire for training and sport riding, ideal for everyday and fitness rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528702451076",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_873922",
        "sku": "873922",
        "name": {
            "es": "Michelin Wild AM2 – 29 x 2.40",
            "en": "Michelin Wild AM2 – 29 x 2.40"
        },
        "slug": "michelin-michelin-wild-am2-29-x-2-40-873922",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_allmountain",
        "productType": "tire",
        "price": 1278,
        "compareAtPrice": 1825,
        "costPrice": 831,
        "averageCost": 831,
        "totalInventoryValue": 13296,
        "stockQuantity": 16,
        "availableStock": 16,
        "inStock": true,
        "inventory": {
            "MAIN": {
                "stock": 16,
                "reserved": 0,
                "available": 16
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/873922_WildAM2_29X2.40_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/873922_WildAM2_29X2.40_2.jpg", "/assets/images/products/bicicleta/873922_WildAM2_29X2.40_3.jpg", "/assets/images/products/bicicleta/873922_WildAM2_29X2.40_4.jpg", "/assets/images/products/bicicleta/873922_WildAM2_29X2.40_5.jpg"]
        },
        "description": {
            "es": "Llanta All Mountain con excelente agarre para terrenos mixtos y técnicos. Ideal para rutas de montaña, curvas y descensos.",
            "en": "All Mountain tire with excellent grip for mixed and technical terrain. Ideal for mountain trails, corners and downhill riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528708739222",
            "classification": "All Mountain"
        },
        "type": "simple",
        "active": true,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-allmountain",
            "r29"
        ]
    },
    {
        "id": "prod_bici_263789",
        "sku": "263789",
        "name": {
            "es": "Michelin Power Gravel – 700 x 40C",
            "en": "Michelin Power Gravel – 700 x 40C"
        },
        "slug": "michelin-michelin-power-gravel-700-x-40c-263789",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_gravel",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 25200,
        "stockQuantity": 14,
        "availableStock": 14,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 14,
                "reserved": 0,
                "available": 14
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_2.jpg", "/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_3.jpg", "/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_4.jpg", "/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_5.jpg"]
        },
        "description": {
            "es": "Llanta Gravel ideal para combinar carretera y caminos de tierra. Ofrece buen agarre, resistencia y comodidad.",
            "en": "Gravel tire ideal for road and dirt riding. Provides good grip, durability and comfort."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "40 mm",
            "diameter": "700C",
            "tubeless": true,
            "ean": "3528702637890",
            "classification": "Gravel"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-gravel",
            "700c"
        ]
    },
    {
        "id": "prod_bici_716689",
        "sku": "716689",
        "name": {
            "es": "Michelin Power Road – 700 x 28",
            "en": "Michelin Power Road – 700 x 28"
        },
        "slug": "michelin-michelin-power-road-700-x-28-716689",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 21600,
        "stockQuantity": 12,
        "availableStock": 12,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 12,
                "reserved": 0,
                "available": 12
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/716689_Power Road_700X28C.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta enfocada en rendimiento y eficiencia, ideal para entrenamientos y recorridos deportivos.",
            "en": "Road tire focused on performance and efficiency, ideal for training and sport riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "28 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528707166890",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_7497",
        "sku": "7497",
        "name": {
            "es": "Michelin Wild AM Performance Line – 27.5 x 2.35",
            "en": "Michelin Wild AM Performance Line – 27.5 x 2.35"
        },
        "slug": "michelin-michelin-wild-am-performance-line-27-5-x-2-35-7497",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_allmountain",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 18000,
        "stockQuantity": 10,
        "availableStock": 10,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 10,
                "reserved": 0,
                "available": 10
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/873922_WildAM2_29X2.40_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta All Mountain para terrenos mixtos, ideal para rutas de montaña que requieren buen agarre y resistencia.",
            "en": "All Mountain tire for mixed terrain, ideal for mountain trails requiring good grip and durability."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.35\"",
            "diameter": "R27.5",
            "tubeless": true,
            "ean": "3528700074970",
            "classification": "All Mountain"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-allmountain",
            "r27.5"
        ]
    },
    {
        "id": "prod_bici_124598",
        "sku": "124598",
        "name": {
            "es": "Michelin World Tour – 650 x 35A / 26 x 1 3/8",
            "en": "Michelin World Tour – 650 x 35A / 26 x 1 3/8"
        },
        "slug": "michelin-michelin-world-tour-650-x-35a-26-x-1-3-8-124598",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 18000,
        "stockQuantity": 10,
        "availableStock": 10,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 10,
                "reserved": 0,
                "available": 10
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/124619_World Tour Classic_R26X1.5_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de turismo y ciudad para bicicletas clásicas, ideal para recorridos cómodos y cotidianos.",
            "en": "Touring and urban tire for classic bicycles, ideal for comfortable everyday rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "35 mm",
            "diameter": "650A / R26",
            "tubeless": false,
            "ean": "3528701245980",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "650a / r26"
        ]
    },
    {
        "id": "prod_bici_335795",
        "sku": "335795",
        "name": {
            "es": "Michelin Airstop – R26 x 1.85-2.40",
            "en": "Michelin Airstop – R26 x 1.85-2.40"
        },
        "slug": "michelin-michelin-airstop-r26-x-1-85-2-40-335795",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 16200,
        "stockQuantity": 9,
        "availableStock": 9,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 9,
                "reserved": 0,
                "available": 9
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/335795_Michelin Airstop_26X1.85-2.40.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara para rodada 26, ideal para bicicletas MTB y urbanas con diferentes medidas compatibles.",
            "en": "26-inch inner tube, ideal for MTB and urban bicycles with compatible tire sizes."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.85–2.40\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528703357957",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "r26"
        ]
    },
    {
        "id": "prod_bici_444613",
        "sku": "444613",
        "name": {
            "es": "Michelin Force AM – 29 x 2.40",
            "en": "Michelin Force AM – 29 x 2.40"
        },
        "slug": "michelin-michelin-force-am-29-x-2-40-444613",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_allmountain",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 14400,
        "stockQuantity": 8,
        "availableStock": 8,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 8,
                "reserved": 0,
                "available": 8
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/444613_Force AM_29X2.40_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/444613_Force AM_29X2.40_2.jpg", "/assets/images/products/bicicleta/444613_Force AM_29X2.40_3.jpg", "/assets/images/products/bicicleta/444613_Force AM_29X2.40_4.jpg", "/assets/images/products/bicicleta/444613_Force AM_29X2.40_5.jpg"]
        },
        "description": {
            "es": "Llanta All Mountain ideal para terrenos mixtos, ofreciendo buen equilibrio entre velocidad, agarre y control.",
            "en": "All Mountain tire ideal for mixed terrain, offering a good balance of speed, grip and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528704446131",
            "classification": "All Mountain"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-allmountain",
            "r29"
        ]
    },
    {
        "id": "prod_bici_122622",
        "sku": "122622",
        "name": {
            "es": "Michelin Dynamic Sport – 700 x 25C",
            "en": "Michelin Dynamic Sport – 700 x 25C"
        },
        "slug": "michelin-michelin-dynamic-sport-700-x-25c-122622",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 10800,
        "stockQuantity": 6,
        "availableStock": 6,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 6,
                "reserved": 0,
                "available": 6
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/122622_Dynamic Sport Black_700X28C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/122622_Dynamic Sport Black_700X28C_2.jpg", "/assets/images/products/bicicleta/122622_Dynamic Sport Black_700X28C_3.jpg", "/assets/images/products/bicicleta/122622_Dynamic Sport Black_700X28C_4.jpg", "/assets/images/products/bicicleta/122622_Dynamic Sport Black_700X28C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta para entrenamiento y uso deportivo, ideal para recorridos diarios y de ejercicio.",
            "en": "Road tire for training and sport riding, ideal for everyday and fitness rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528701226224",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_263967",
        "sku": "263967",
        "name": {
            "es": "Michelin City'J – 24 x 1 3/8 x 1 1/4",
            "en": "Michelin City'J – 24 x 1 3/8 x 1 1/4"
        },
        "slug": "michelin-michelin-city-j-24-x-1-3-8-x-1-1-4-263967",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 10800,
        "stockQuantity": 6,
        "availableStock": 6,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 6,
                "reserved": 0,
                "available": 6
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/396813_24x1.75_City J_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta urbana para bicicletas juveniles, ideal para movilidad diaria y recorridos recreativos.",
            "en": "Urban tire for youth bicycles, ideal for everyday mobility and recreational rides."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1 3/8–1 1/4\"",
            "diameter": "R24",
            "tubeless": false,
            "ean": "3528702639672",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r24"
        ]
    },
    {
        "id": "prod_bici_424679",
        "sku": "424679",
        "name": {
            "es": "Michelin Power Gravel – 700 x 35C",
            "en": "Michelin Power Gravel – 700 x 35C"
        },
        "slug": "michelin-michelin-power-gravel-700-x-35c-424679",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_gravel",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 10800,
        "stockQuantity": 6,
        "availableStock": 6,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 6,
                "reserved": 0,
                "available": 6
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/263789_Power Gravel Black_700X40C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta Gravel para recorridos mixtos, ideal para combinar carretera y caminos de tierra con buen agarre.",
            "en": "Gravel tire for mixed routes, ideal for combining road and dirt riding with good grip."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "35 mm",
            "diameter": "700C",
            "tubeless": true,
            "ean": "3528704246793",
            "classification": "Gravel"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-gravel",
            "700c"
        ]
    },
    {
        "id": "prod_bici_679076",
        "sku": "679076",
        "name": {
            "es": "Michelin Protek Access Line – 700 x 32C",
            "en": "Michelin Protek Access Line – 700 x 32C"
        },
        "slug": "michelin-michelin-protek-access-line-700-x-32c-679076",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 9000,
        "stockQuantity": 5,
        "availableStock": 5,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 5,
                "reserved": 0,
                "available": 5
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/679076_Protek_700X32C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/679076_Protek_700X32C_2.jpg", "/assets/images/products/bicicleta/679076_Protek_700X32C_3.jpg", "/assets/images/products/bicicleta/679076_Protek_700X32C_4.jpg", "/assets/images/products/bicicleta/679076_Protek_700X32C_5.jpg"]
        },
        "description": {
            "es": "Llanta urbana y de trekking, ideal para uso cotidiano y recorridos donde buscas durabilidad y protección.",
            "en": "Urban and trekking tire, ideal for everyday use and rides where durability and protection matter."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "32 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528706790768",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "700c"
        ]
    },
    {
        "id": "prod_bici_696115",
        "sku": "696115",
        "name": {
            "es": "Michelin Wildrock'R – 26 x 2.10",
            "en": "Michelin Wildrock'R – 26 x 2.10"
        },
        "slug": "michelin-michelin-wildrock-r-26-x-2-10-696115",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_mtb",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 7200,
        "stockQuantity": 4,
        "availableStock": 4,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 4,
                "reserved": 0,
                "available": 4
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/824510_Wildrock R_26X2.25_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta MTB para terrenos variados, ideal para ciclistas que buscan tracción y control fuera del asfalto.",
            "en": "MTB tire for varied terrain, ideal for riders looking for traction and control off-road."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.10\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528706961151",
            "classification": "Montaña / MTB"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-mtb",
            "r26"
        ]
    },
    {
        "id": "prod_bici_735655",
        "sku": "735655",
        "name": {
            "es": "Michelin Power Cup Tubular – 700 x 25C",
            "en": "Michelin Power Cup Tubular – 700 x 25C"
        },
        "slug": "michelin-michelin-power-cup-tubular-700-x-25c-735655",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_tubular",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 7200,
        "stockQuantity": 4,
        "availableStock": 4,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 4,
                "reserved": 0,
                "available": 4
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/735655_Power Cup Tubular_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Tubular de ruta de alto rendimiento, ideal para competencias y ciclistas que buscan velocidad.",
            "en": "High-performance road tubular, ideal for racing and cyclists looking for speed."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528707356550",
            "classification": "Ruta / Tubular"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-tubular",
            "700c"
        ]
    },
    {
        "id": "prod_bici_85612",
        "sku": "85612",
        "name": {
            "es": "Michelin Force AM CL TS TLR – 29 x 2.25",
            "en": "Michelin Force AM CL TS TLR – 29 x 2.25"
        },
        "slug": "michelin-michelin-force-am-cl-ts-tlr-29-x-2-25-85612",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_allmountain",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 5400,
        "stockQuantity": 3,
        "availableStock": 3,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 3,
                "reserved": 0,
                "available": 3
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/85612_Force AM TS_29X2.25_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/85612_Force AM TS_29X2.25_2.jpg", "/assets/images/products/bicicleta/85612_Force AM TS_29X2.25_3.jpg", "/assets/images/products/bicicleta/85612_Force AM TS_29X2.25_4.jpg", "/assets/images/products/bicicleta/85612_Force AM TS_29X2.25_5.jpg"]
        },
        "description": {
            "es": "Llanta All Mountain que combina buen rodamiento, agarre y control para recorridos de montaña.",
            "en": "All Mountain tire combining rolling efficiency, grip and control for mountain riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.25\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528700856125",
            "classification": "All Mountain"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-allmountain",
            "r29"
        ]
    },
    {
        "id": "prod_bici_574198",
        "sku": "574198",
        "name": {
            "es": "Michelin Country J – R20 x 1.75",
            "en": "Michelin Country J – R20 x 1.75"
        },
        "slug": "michelin-michelin-country-j-r20-x-1-75-574198",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 5400,
        "stockQuantity": 3,
        "availableStock": 3,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 3,
                "reserved": 0,
                "available": 3
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/575886_Country J_24X1.75_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta para bicicleta juvenil, ideal para uso urbano, recreativo y recorridos cotidianos.",
            "en": "Tire for youth bicycles, ideal for urban, recreational and everyday riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.75\"",
            "diameter": "R20",
            "tubeless": false,
            "ean": "3528705741983",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r20"
        ]
    },
    {
        "id": "prod_bici_632739",
        "sku": "632739",
        "name": {
            "es": "Michelin Wild Enduro Rear – R27.5 x 2.40",
            "en": "Michelin Wild Enduro Rear – R27.5 x 2.40"
        },
        "slug": "michelin-michelin-wild-enduro-rear-r27-5-x-2-40-632739",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_enduro",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 5400,
        "stockQuantity": 3,
        "availableStock": 3,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 3,
                "reserved": 0,
                "available": 3
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/226243_29x2.40_Wild Enduro Rear_GumX_CL_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta trasera para Enduro, ideal para terrenos técnicos y descensos. Ofrece buena tracción y control.",
            "en": "Rear Enduro tire, ideal for technical terrain and downhill riding. Provides good traction and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.40\"",
            "diameter": "R27.5",
            "tubeless": true,
            "ean": "3528706327391",
            "classification": "Enduro / Downhill"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-enduro",
            "r27.5"
        ]
    },
    {
        "id": "prod_bici_402210",
        "sku": "402210",
        "name": {
            "es": "Michelin Pro 3 Race – 700 x 23C",
            "en": "Michelin Pro 3 Race – 700 x 23C"
        },
        "slug": "michelin-michelin-pro-3-race-700-x-23c-402210",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 3600,
        "stockQuantity": 2,
        "availableStock": 2,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 2,
                "reserved": 0,
                "available": 2
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/393350_Pro 4 Service Course_700X23C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta deportiva, ideal para ciclistas que buscan velocidad y rendimiento en sus recorridos.",
            "en": "Sport road tire, ideal for cyclists looking for speed and performance."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528704022106",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_432310",
        "sku": "432310",
        "name": {
            "es": "Michelin Lithion.3 – 700 x 25C",
            "en": "Michelin Lithion.3 – 700 x 25C"
        },
        "slug": "michelin-michelin-lithion-3-700-x-25c-432310",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 3600,
        "stockQuantity": 2,
        "availableStock": 2,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 2,
                "reserved": 0,
                "available": 2
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_2.jpg", "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_3.jpg", "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_4.jpg", "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_5.jpg"]
        },
        "description": {
            "es": "Llanta de ruta para entrenamiento, ideal para ciclistas que buscan buen rendimiento y kilometraje.",
            "en": "Road training tire, ideal for cyclists looking for good performance and mileage."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528704323104",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_741070",
        "sku": "741070",
        "name": {
            "es": "Michelin E-Wild Rear – R27.5 x 2.60",
            "en": "Michelin E-Wild Rear – R27.5 x 2.60"
        },
        "slug": "michelin-michelin-e-wild-rear-r27-5-x-2-60-741070",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_emtb",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 3600,
        "stockQuantity": 2,
        "availableStock": 2,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 2,
                "reserved": 0,
                "available": 2
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/920622_E-Wild Rear CL_29X2.60_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta trasera para E-MTB, ideal para terrenos exigentes y recorridos técnicos. Ofrece buena tracción y resistencia.",
            "en": "Rear E-MTB tire, ideal for demanding terrain and technical trails. Provides good traction and durability."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.60\"",
            "diameter": "R27.5",
            "tubeless": true,
            "ean": "3528707410702",
            "classification": "E-MTB / Montaña Eléctrica"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-emtb",
            "r27.5"
        ]
    },
    {
        "id": "prod_bici_824510",
        "sku": "824510",
        "name": {
            "es": "Michelin Wildrock R – 26 x 2.25",
            "en": "Michelin Wildrock R – 26 x 2.25"
        },
        "slug": "michelin-michelin-wildrock-r-26-x-2-25-824510",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_mtb",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 3600,
        "stockQuantity": 2,
        "availableStock": 2,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 2,
                "reserved": 0,
                "available": 2
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/824510_Wildrock R_26X2.25_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta MTB para terrenos exigentes, ideal para ciclistas que buscan buena tracción y control.",
            "en": "MTB tire for demanding terrain, ideal for riders looking for good traction and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.25\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528708245105",
            "classification": "Montaña / MTB"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-mtb",
            "r26"
        ]
    },
    {
        "id": "prod_bici_947290",
        "sku": "947290",
        "name": {
            "es": "Michelin Wild XC – R29 x 2.35",
            "en": "Michelin Wild XC – R29 x 2.35"
        },
        "slug": "michelin-michelin-wild-xc-r29-x-2-35-947290",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_xc",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 3600,
        "stockQuantity": 2,
        "availableStock": 2,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 2,
                "reserved": 0,
                "available": 2
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/405828_Wild XC Racing Line_29X2.35_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta Cross Country para MTB, ideal para recorridos de montaña donde buscas velocidad, agarre y control.",
            "en": "Cross Country MTB tire, ideal for mountain rides where speed, grip and control are important."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.35\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528709472906",
            "classification": "Cross Country (XC)"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-xc",
            "r29"
        ]
    },
    {
        "id": "prod_bici_14873",
        "sku": "14873",
        "name": {
            "es": "Michelin Protek – R20 x 1.5",
            "en": "Michelin Protek – R20 x 1.5"
        },
        "slug": "michelin-michelin-protek-r20-x-1-5-14873",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/679076_Protek_700X32C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta urbana y de trekking, ideal para uso diario y recorridos donde buscas protección y durabilidad.",
            "en": "Urban and trekking tire, ideal for everyday riding where protection and durability matter."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "1.50\"",
            "diameter": "R20",
            "tubeless": false,
            "ean": "3528700148732",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r20"
        ]
    },
    {
        "id": "prod_bici_162539",
        "sku": "162539",
        "name": {
            "es": "Michelin Lithion.3 – 700 x 25C",
            "en": "Michelin Lithion.3 – 700 x 25C"
        },
        "slug": "michelin-michelin-lithion-3-700-x-25c-162539",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta para entrenamiento y uso deportivo, ideal para quienes buscan rendimiento y buena duración.",
            "en": "Road training and sport tire, ideal for riders looking for performance and good durability."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "25 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528701625393",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_222958",
        "sku": "222958",
        "name": {
            "es": "Michelin Protek Max – 20 x 2.20",
            "en": "Michelin Protek Max – 20 x 2.20"
        },
        "slug": "michelin-michelin-protek-max-20-x-2-20-222958",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_urbana",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/259527_Protek Max_26X2.20_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta urbana y de trekking con protección, ideal para recorridos diarios y uso recreativo.",
            "en": "Urban and trekking tire with protection, ideal for everyday and recreational riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.20\"",
            "diameter": "R20",
            "tubeless": false,
            "ean": "3528702229583",
            "classification": "Urbana / Ciudad"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-urbana",
            "r20"
        ]
    },
    {
        "id": "prod_bici_229650",
        "sku": "229650",
        "name": {
            "es": "Michelin Airstop – 700 x 18-23C, válvula 40 mm",
            "en": "Michelin Airstop – 700 x 18-23C, válvula 40 mm"
        },
        "slug": "michelin-michelin-airstop-700-x-18-23c-valvula-40-mm-229650",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_camara",
        "productType": "part",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/075096_Michelin Airstop A1_700X18-25C.jpg",
            "gallery": []
        },
        "description": {
            "es": "Cámara para bicicleta de ruta 700C, ideal para medidas estrechas y uso deportivo.",
            "en": "700C road bike inner tube, ideal for narrow tire sizes and sport riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "18–23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528702296509",
            "classification": "Cámara"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-camara",
            "700c"
        ]
    },
    {
        "id": "prod_bici_274530",
        "sku": "274530",
        "name": {
            "es": "Michelin Power Competition Tubular – 700 x 28C",
            "en": "Michelin Power Competition Tubular – 700 x 28C"
        },
        "slug": "michelin-michelin-power-competition-tubular-700-x-28c-274530",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_tubular",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/735655_Power Cup Tubular_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Tubular de ruta orientado a competencia, ideal para ciclistas que buscan velocidad y rendimiento.",
            "en": "Road tubular designed for racing, ideal for cyclists looking for speed and performance."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "28 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528702745304",
            "classification": "Ruta / Tubular"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-tubular",
            "700c"
        ]
    },
    {
        "id": "prod_bici_405828",
        "sku": "405828",
        "name": {
            "es": "Michelin Wild XC Racing Line – 29 x 2.35",
            "en": "Michelin Wild XC Racing Line – 29 x 2.35"
        },
        "slug": "michelin-michelin-wild-xc-racing-line-29-x-2-35-405828",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_xc",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/405828_Wild XC Racing Line_29X2.35_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta Cross Country de alto rendimiento, ideal para competencias y entrenamientos exigentes. Ofrece agarre, velocidad y control.",
            "en": "High-performance Cross Country tire, ideal for racing and demanding training. Provides grip, speed and control."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.35\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528704058280",
            "classification": "Cross Country (XC)"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-xc",
            "r29"
        ]
    },
    {
        "id": "prod_bici_519797",
        "sku": "519797",
        "name": {
            "es": "Michelin Country Grip'R – 26 x 2.10",
            "en": "Michelin Country Grip'R – 26 x 2.10"
        },
        "slug": "michelin-michelin-country-grip-r-26-x-2-10-519797",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_mtb",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/519797_26X2.10_Country Grip'r_1.jpg",
            "gallery": ["/assets/images/products/bicicleta/519797_26X2.10_Country Grip'r_2.jpg", "/assets/images/products/bicicleta/519797_26X2.10_Country Grip'r_3.jpg", "/assets/images/products/bicicleta/519797_26X2.10_Country Grip'r_4.jpg", "/assets/images/products/bicicleta/519797_26X2.10_Country Grip'r_5.jpg"]
        },
        "description": {
            "es": "Llanta MTB recreativa, ideal para terrenos variados y recorridos donde buscas buen agarre y control.",
            "en": "Recreational MTB tire, ideal for varied terrain and rides where good grip and control are desired."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.10\"",
            "diameter": "R26",
            "tubeless": false,
            "ean": "3528705197971",
            "classification": "Montaña / MTB"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-mtb",
            "r26"
        ]
    },
    {
        "id": "prod_bici_731432",
        "sku": "731432",
        "name": {
            "es": "Michelin Power All Season – 700 x 23",
            "en": "Michelin Power All Season – 700 x 23"
        },
        "slug": "michelin-michelin-power-all-season-700-x-23-731432",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/146404_Power All Season_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta para uso deportivo, ideal para ciclistas que buscan rendimiento y confianza en sus recorridos.",
            "en": "Road tire for sport riding, ideal for cyclists looking for performance and confidence."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528707314321",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    },
    {
        "id": "prod_bici_901034",
        "sku": "901034",
        "name": {
            "es": "Michelin Jet XC2 Racing Line – 29 x 2.25",
            "en": "Michelin Jet XC2 Racing Line – 29 x 2.25"
        },
        "slug": "michelin-michelin-jet-xc2-racing-line-29-x-2-25-901034",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_xc",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/901034_Jet XC2_29X2.25_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta Cross Country enfocada en velocidad y eficiencia, ideal para competencias y recorridos de montaña.",
            "en": "Cross Country tire focused on speed and efficiency, ideal for racing and mountain riding."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "2.25\"",
            "diameter": "R29",
            "tubeless": true,
            "ean": "3528709010344",
            "classification": "Cross Country (XC)"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-xc",
            "r29"
        ]
    },
    {
        "id": "prod_bici_923546",
        "sku": "923546",
        "name": {
            "es": "Michelin Lithion.3 – 700 x 23C",
            "en": "Michelin Lithion.3 – 700 x 23C"
        },
        "slug": "michelin-michelin-lithion-3-700-x-23c-923546",
        "brand": "Michelin",
        "categoryId": "cat_bicicleta",
        "subcategoryId": "cat_bici_ruta",
        "productType": "tire",
        "price": 3000,
        "compareAtPrice": 3500,
        "costPrice": 1800,
        "averageCost": 1800,
        "totalInventoryValue": 1800,
        "stockQuantity": 1,
        "availableStock": 1,
        "inStock": false,
        "inventory": {
            "MAIN": {
                "stock": 1,
                "reserved": 0,
                "available": 1
            }
        },
        "images": {
            "main": "/assets/images/products/bicicleta/432310_Lithion 3 Red_700X25C_1.jpg",
            "gallery": []
        },
        "description": {
            "es": "Llanta de ruta para entrenamiento y rendimiento, ideal para recorridos deportivos y ciclistas que buscan buen kilometraje.",
            "en": "Road training and performance tire, ideal for sport rides and cyclists looking for good mileage."
        },
        "features": {
            "es": [
                "Tecnología Michelin de alta durabilidad",
                "Excelente adherencia y control en la conducción",
                "Calidad de equipo original"
            ],
            "en": [
                "High durability Michelin technology",
                "Excellent grip and handling control",
                "Original equipment manufacturer quality"
            ]
        },
        "applications": [
            "Bicicleta de montaña, ruta o ciudad según clasificación"
        ],
        "specifications": {
            "width": "23 mm",
            "diameter": "700C",
            "tubeless": false,
            "ean": "3528709235464",
            "classification": "Ruta"
        },
        "type": "simple",
        "active": false,
        "featured": false,
        "newArrival": true,
        "bestSeller": false,
        "tags": [
            "michelin",
            "bicicleta",
            "bici-ruta",
            "700c"
        ]
    }
];

export const seedBicycleCatalog = functions
    .runWith({ timeoutSeconds: 300, memory: '512MB' })
    .https.onRequest(async (req, res) => {
        try {
            console.log('[SeedBicycle] Starting seeding of Bicicleta category and products...');
            
            // 1. Categories batch
            const batchCat = db.batch();
            const catMainRef = db.collection('categories').doc(BICYCLE_MAIN_CATEGORY.id);
            batchCat.set(catMainRef, {
                ...BICYCLE_MAIN_CATEGORY,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            for (const sc of BICYCLE_SUBCATEGORIES) {
                const ref = db.collection('categories').doc(sc.id);
                batchCat.set(ref, {
                    id: sc.id,
                    parentId: 'cat_bicicleta',
                    name: { es: sc.es, en: sc.en },
                    slug: sc.slug,
                    icon: sc.icon,
                    active: true,
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            }
            await batchCat.commit();
            console.log('[SeedBicycle] Categories committed successfully.');

            // 2. Products batch
            const batchProd = db.batch();
            for (const prod of MICHELIN_BICYCLE_PRODUCTS) {
                const prodRef = db.collection('products').doc(prod.id);
                batchProd.set(prodRef, {
                    ...prod,
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            }
            await batchProd.commit();
            console.log();

            res.json({
                success: true,
                message: 'Bicicleta category and 64 SKUs successfully seeded into Firestore!',
                categoriesCount: BICYCLE_SUBCATEGORIES.length + 1,
                productsCount: MICHELIN_BICYCLE_PRODUCTS.length
            });
        } catch (err: any) {
            console.error('[SeedBicycle] Error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    });
