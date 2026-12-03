תיקיית assets — מודלי GLB חיצוניים (אופציונלי)
=============================================
המשחק טוען כל קובץ שמופיע כאן. אם קובץ חסר או נכשל — מוצג אוטומטית מודל הגיבוי החלק המובנה (בלי קוביות).
אפשר לשנות את תיקיית הבסיס לפני הטעינה:  window.ASSET_BASE='https://cdn.example.com/assets/';

דמויות: ערכת האווטארים מהדוגמאות (Avaturn) מובנית בתוך קובץ ה-HTML ופועלת בלי קבצים חיצוניים.
  - כל NPC והשחקן מקבלים פנים, שיער, לבוש וציוד לפי התפקיד; רק הקרובים לשחקן מוצגים כאווטאר (LOD).
  - כיבוי:  window.AVATAR_KIT=false   (לפני טעינת המשחק)
  - כדי שקבצי characters/ למטה יגברו על האווטאר:  window.PREFER_ASSET_GLB=true

characters/  (דמויות; כיוון: פנים אל +Z, כפות רגליים ב־Y=0; הגובה מותאם אוטומטית ל־1.78 מ')
  police.glb  firefighter.glb  doctor.glb  nurse.glb  teacher.glb  farmer.glb  fisher.glb
  cook.glb  shopkeeper.glb  trader.glb  athlete.glb  kid.glb  elder.glb
  citizen-male.glb  citizen-female.glb   (ברירת מחדל לשאר התושבים)
  אנימציות (שם ה-clip, לא תלוי רישיות): Idle  Walk  Talk  (אופציונלי: Work / Wave)

vehicles/    (אורך הרכב מותאם אוטומטית; חזית ל־+Z)
  police-car.glb  ambulance.glb  fire-truck.glb  car-red.glb

buildings/   (מותאם לשטח המבנה; כפתורי האינטראקציה והשלטים המקוריים נשארים פעילים)
  station.glb (משטרה)  hospital.glb  fire-station.glb  school.glb  sport-court.glb
  greenhouse.glb  farm.glb  clothes-shop.glb  spa.glb  home.glb  home-extension.glb

API למפתחים:  ModelManager / window.MM
  MM.paths.characters.cop = 'characters/my-cop.glb'
  MM.attachCharacter(v,'cop')  MM.attachObject(entity,'vehicles/x.glb',{len:4})  MM.info()

קובץ manifest.json (חשוב):
  ברשימה הזו (assets/manifest.json) מופיעים הקבצים שבאמת קיימים בתיקייה, למשל ["characters/police.glb","vehicles/car-red.glb"].
  המשחק מבקש מהשרת רק קבצים שברשימה, כך שאין שגיאות 404 בקונסול. כשמוסיפים קובץ GLB – מוסיפים את שמו גם ל-manifest.json.
  אם מוחקים את manifest.json, המשחק חוזר לנסות כל נתיב (עם 404 לקבצים חסרים, בלי נזק).
