const keys =
  "suv|featured|terms|privacy|contact|transmission|white|graphite|silver|blue|black|green|navigation|camera|heated|cruise|sunroof|recordDate|engineOil|gearboxOil|none|minor|repairHistory|version|valid|indicative|status|new|in_progress|resolved|requested|reviewing|cancelled|booked|operator".split(
    "|",
  );
const words: Record<string, string> = {
  fr: "SUV|Sélection|Conditions et responsabilités|Confidentialité|Demande d’achat|Transmission|Blanc nacré|Graphite|Argent|Bleu nuit|Noir|Vert sauge|Navigation|Caméra arrière|Sièges chauffants|Régulateur de vitesse|Toit ouvrant|Date du rapport|Fuite d’huile moteur|Fuite de transmission|Aucune notée|Suintement léger noté|Notes de réparation|Version|Valable jusqu’au|Devis indicatif|Statut|Nouveau|En cours|Résolu|Demandé|En cours d’examen|Annulé|Réservé|Console opérateur",
  es: "SUV|Destacados|Condiciones y responsabilidades|Privacidad|Consulta de compra|Transmisión|Blanco perlado|Grafito|Plata|Azul medianoche|Negro|Verde salvia|Navegación|Cámara trasera|Asientos calefactados|Control de crucero|Techo solar|Fecha del informe|Fuga de aceite del motor|Fuga de transmisión|Ninguna registrada|Filtración leve registrada|Notas de reparación|Versión|Válido hasta|Cotización orientativa|Estado|Nuevo|En proceso|Resuelto|Solicitado|En revisión|Cancelado|Reservado|Panel del operador",
  pt: "SUV|Destaques|Condições e responsabilidades|Privacidade|Consulta de compra|Transmissão|Branco pérola|Grafite|Prata|Azul noturno|Preto|Verde sálvia|Navegação|Câmara traseira|Bancos aquecidos|Controlo de velocidade|Teto de abrir|Data do relatório|Fuga de óleo do motor|Fuga na transmissão|Nenhuma registada|Pequena fuga registada|Notas de reparação|Versão|Válido até|Orçamento indicativo|Estado|Novo|Em curso|Resolvido|Solicitado|Em análise|Cancelado|Reservado|Painel do operador",
  ar: "دفع رباعي|المميز|الشروط والمسؤوليات|الخصوصية|استفسار شراء|ناقل الحركة|أبيض لؤلؤي|جرافيت|فضي|أزرق ليلي|أسود|أخضر هادئ|ملاحة|كاميرا خلفية|مقاعد مدفأة|مثبت سرعة|فتحة سقف|تاريخ التقرير|تسرب زيت المحرك|تسرب ناقل الحركة|لا يوجد مسجل|رشح بسيط مسجل|ملاحظات الإصلاح|الإصدار|صالح حتى|عرض سعر استرشادي|الحالة|جديد|قيد التنفيذ|تم الحل|مطلوب|قيد المراجعة|ملغى|محجوز|لوحة المشغل",
  de: "SUV|Empfohlen|Bedingungen und Verantwortung|Datenschutz|Kaufanfrage|Getriebe|Perlweiß|Graphit|Silber|Nachtblau|Schwarz|Salbeigrün|Navigation|Rückfahrkamera|Sitzheizung|Tempomat|Schiebedach|Berichtsdatum|Motorölverlust|Getriebeölverlust|Keiner vermerkt|Leichtes Schwitzen vermerkt|Reparaturhinweise|Version|Gültig bis|Unverbindliches Angebot|Status|Neu|In Bearbeitung|Erledigt|Angefragt|In Prüfung|Storniert|Gebucht|Verwaltung",
  pl: "SUV|Polecane|Warunki i odpowiedzialność|Prywatność|Zapytanie o zakup|Skrzynia biegów|Perłowa biel|Grafit|Srebrny|Granatowy|Czarny|Szałwiowa zieleń|Nawigacja|Kamera cofania|Podgrzewane fotele|Tempomat|Szyberdach|Data raportu|Wyciek oleju silnika|Wyciek ze skrzyni|Nie odnotowano|Odnotowano lekkie pocenie|Uwagi o naprawach|Wersja|Ważne do|Wycena orientacyjna|Status|Nowe|W trakcie|Rozwiązane|Zgłoszone|Weryfikacja|Anulowane|Zarezerwowane|Panel operatora",
  ro: "SUV|Recomandate|Condiții și responsabilități|Confidențialitate|Cerere de cumpărare|Transmisie|Alb perlat|Grafit|Argintiu|Albastru închis|Negru|Verde salvie|Navigație|Cameră spate|Scaune încălzite|Pilot automat|Trapă|Data raportului|Pierdere de ulei motor|Pierdere la transmisie|Niciuna înregistrată|Ușoară scurgere înregistrată|Note de reparație|Versiune|Valabil până la|Ofertă orientativă|Stare|Nou|În curs|Rezolvat|Solicitat|În analiză|Anulat|Rezervat|Panou operator",
  uk: "Позашляховик|Рекомендовані|Умови й відповідальність|Конфіденційність|Запит на купівлю|Коробка передач|Перламутровий білий|Графітовий|Срібний|Темно-синій|Чорний|Шавлієво-зелений|Навігація|Камера заднього огляду|Підігрів сидінь|Круїз-контроль|Люк|Дата звіту|Витік оливи двигуна|Витік із трансмісії|Не зафіксовано|Зафіксовано легке просочування|Примітки про ремонт|Версія|Дійсне до|Орієнтовний розрахунок|Статус|Новий|У роботі|Вирішено|Замовлено|На перевірці|Скасовано|Заброньовано|Панель оператора",
  tr: "SUV|Öne çıkanlar|Koşullar ve sorumluluklar|Gizlilik|Satın alma talebi|Şanzıman|İnci beyazı|Grafit|Gümüş|Gece mavisi|Siyah|Adaçayı yeşili|Navigasyon|Geri görüş kamerası|Isıtmalı koltuklar|Hız sabitleyici|Açılır tavan|Rapor tarihi|Motor yağı kaçağı|Şanzıman kaçağı|Kaydedilmemiş|Hafif sızıntı kaydı|Onarım notları|Sürüm|Geçerlilik tarihi|Ön teklif|Durum|Yeni|İşlemde|Çözüldü|Talep edildi|İnceleniyor|İptal edildi|Rezerve|Operatör paneli",
};
export const extras: Record<string, Record<string, string>> = {};
for (const [locale, line] of Object.entries(words)) {
  const values = line.split("|");
  if (values.length !== keys.length)
    throw new Error("Translation structure mismatch: " + locale);
  extras[locale] = Object.fromEntries(keys.map((k, i) => [k, values[i]]));
}
const copy: Record<string, Record<string, string>> = {
  fr: {
    faq1: "Que comprend mon devis ?",
    faq1a:
      "Le véhicule, 200 $ de transport intérieur, 100 $ de courtage, les options et le fret disponible. Taxes d’importation, frais à destination et assurance sont exclus sauf accord contraire.",
    faq2: "Puis-je faire inspecter avant d’acheter ?",
    faq2a:
      "L’inspection indépendante coûte 250 $. Une demande téléphonique de 30 $ couvre jusqu’à 10 questions. Disponibilité et conditions sont confirmées avant paiement.",
    faq3: "Pourquoi certaines voitures n’ont-elles pas de vue 3D ?",
    faq3a:
      "Le bouton apparaît uniquement pour un modèle préparé à partir de photos suffisantes et approuvé. Les photos restent la vue par défaut. Aucun véhicule de démonstration n’a actuellement de modèle approuvé.",
    footer: "Des voyages choisis avec soin. Au départ de Corée.",
    illustrative:
      "Illustration générée par IA pour cette démonstration, pas une photo d’un véhicule en vente.",
    sampleReport: "Rapport exemple · données fictives",
    repaired: "Exemple : réparation d’un panneau extérieur notée",
    noRepair: "Aucune réparation notée dans le document exemple",
    translationNote:
      "Document de référence structuré. Cette démonstration ne constitue pas une inspection vérifiée d’un véhicule réel.",
    exclusions:
      "Hors droits d’importation, frais à destination, assurance et livraison locale. Sous réserve de disponibilité et confirmation finale.",
    error: "Une erreur est survenue. Réessayez.",
    emailPending: "Devis enregistré. La messagerie reste à configurer.",
    emailSent: "Votre devis a été envoyé.",
    loginNeeded: "Connectez-vous pour enregistrer et suivre vos demandes.",
    modelNote:
      "Modèle 3D de référence basé sur des photos. Consultez les photos originales et le rapport d’état pour l’état réel.",
  },
  es: {
    step1Body: "Explora los vehículos y sus detalles.",
    step2Body: "Elige tu puerto y revisa los costes.",
    step3Body: "Solicita inspección o consulta al vendedor.",
    step4Body: "Sigue cada etapa desde tu cuenta.",
    faq1: "¿Qué incluye mi cotización?",
    faq1a:
      "El vehículo, $200 de transporte interno, $100 de comisión, opciones y flete disponible. Impuestos de importación, gastos en destino y seguro no están incluidos salvo acuerdo.",
    faq2: "¿Puedo inspeccionar antes de comprar?",
    faq2a:
      "La inspección independiente cuesta $250. Una consulta telefónica de $30 incluye hasta 10 preguntas. Las condiciones se confirman antes del pago.",
    faq3: "¿Por qué algunos coches no tienen vista 3D?",
    faq3a:
      "El botón aparece solo si hay fotos suficientes y un modelo preparado y aprobado. Las fotos originales son la vista inicial. Los vehículos de demostración aún no tienen modelos aprobados.",
    footer: "Viajes elegidos con cuidado. Comenzando en Corea.",
    illustrative:
      "Ilustración creada por IA para esta demo. No es una foto de un coche a la venta.",
    sampleReport: "Informe de ejemplo · datos ficticios",
    repaired: "Ejemplo: reparación de un panel exterior registrada",
    noRepair: "No consta reparación en el documento de ejemplo",
    translationNote:
      "Informe de referencia estructurado. No es una inspección verificada de un vehículo real.",
    exclusions:
      "Excluye aranceles, gastos en destino, seguro y entrega local. Sujeto a disponibilidad y confirmación final.",
    error: "Ha ocurrido un error. Inténtalo de nuevo.",
    emailPending: "Cotización guardada. Falta configurar el envío de correo.",
    emailSent: "Tu cotización se ha enviado.",
    loginNeeded: "Inicia sesión para guardar y seguir tus solicitudes.",
    modelNote:
      "Modelo orientativo basado en fotos. Consulta las imágenes originales y el informe para conocer el estado real.",
  },
  pt: {
    step1Body: "Explore os veículos e os seus detalhes.",
    step2Body: "Escolha o porto e confira os custos.",
    step3Body: "Peça uma inspeção ou pergunte ao vendedor.",
    step4Body: "Acompanhe as etapas na sua conta.",
    faq1: "O que inclui o orçamento?",
    faq1a:
      "Veículo, $200 de transporte interno, $100 de intermediação, opções e frete disponível. Impostos de importação, custos no destino e seguro excluídos salvo acordo.",
    faq2: "Posso inspecionar antes de comprar?",
    faq2a:
      "A inspeção independente custa $250. Uma consulta telefónica de $30 inclui até 10 perguntas. Disponibilidade e condições são confirmadas antes do pagamento.",
    faq3: "Por que alguns carros não têm vista 3D?",
    faq3a:
      "O botão só aparece quando há fotos suficientes e um modelo preparado e aprovado. As fotos originais são a vista inicial. Nenhum veículo de demonstração tem ainda modelo aprovado.",
    footer: "Viagens escolhidas com cuidado. A começar na Coreia.",
    illustrative:
      "Ilustração criada por IA para esta demonstração. Não é uma foto de um veículo à venda.",
    sampleReport: "Relatório de exemplo · dados fictícios",
    repaired: "Exemplo: reparação de painel exterior registada",
    noRepair: "Sem reparação registada no documento de exemplo",
    translationNote:
      "Relatório de referência estruturado. Não é uma inspeção verificada de um veículo real.",
    exclusions:
      "Exclui impostos, custos no destino, seguro e entrega local. Sujeito a disponibilidade e confirmação final.",
    error: "Ocorreu um erro. Tente novamente.",
    emailPending: "Orçamento guardado. O envio de e-mail aguarda configuração.",
    emailSent: "O seu orçamento foi enviado.",
    loginNeeded: "Entre para guardar e acompanhar os pedidos.",
    modelNote:
      "Modelo de referência baseado em fotos. Consulte as fotos originais e o relatório para conhecer o estado real.",
  },
  ar: {
    noResults: "لا توجد سيارات مطابقة. عدّل خيارات البحث.",
    step1Body: "استكشف السيارات وتفاصيلها.",
    step2Body: "اختر ميناءك وتعرّف على التكلفة.",
    step3Body: "اطلب فحصًا أو اسأل البائع.",
    step4Body: "تابع المراحل من حسابك.",
    faq1: "ما الذي يشمله عرض السعر؟",
    faq1a:
      "سعر السيارة و200 دولار للنقل الداخلي و100 دولار للوساطة والخيارات والشحن المتاح. لا يشمل رسوم الاستيراد والمصاريف المحلية والتأمين إلا باتفاق.",
    faq2: "هل يمكن فحص السيارة قبل الشراء؟",
    faq2a:
      "الفحص المستقل 250 دولارًا، والاستفسار الهاتفي 30 دولارًا لما يصل إلى 10 أسئلة. تُؤكد الشروط والإمكانية قبل الدفع.",
    faq3: "لماذا لا تتوفر رؤية ثلاثية الأبعاد لبعض السيارات؟",
    faq3a:
      "يظهر الزر فقط إذا كانت الصور كافية وأُنشئ النموذج واعتُمد. الصور الأصلية هي العرض الأساسي. لا توجد نماذج معتمدة لسيارات العرض التجريبي حاليًا.",
    footer: "رحلات بعناية. تبدأ من كوريا.",
    illustrative:
      "رسم توضيحي بالذكاء الاصطناعي للعرض التجريبي، وليس صورة لسيارة معروضة للبيع.",
    sampleReport: "تقرير توضيحي · بيانات افتراضية",
    repaired: "مثال: تسجيل إصلاح لوح خارجي",
    noRepair: "لا إصلاح مسجل في المستند التوضيحي",
    translationNote: "تقرير مرجعي منظم. ليس فحصًا موثقًا لسيارة حقيقية.",
    exclusions:
      "لا يشمل رسوم الاستيراد والمصاريف في الوجهة والتأمين والتوصيل المحلي. يخضع للتوفر والتأكيد النهائي.",
    error: "حدث خطأ. يُرجى إعادة المحاولة.",
    emailPending: "تم حفظ العرض. إرسال البريد ينتظر الإعداد.",
    emailSent: "تم إرسال عرض السعر.",
    loginNeeded: "سجّل الدخول لحفظ طلباتك ومتابعتها.",
    modelNote:
      "نموذج مرجعي مبني على الصور. راجع الصور الأصلية وتقرير الحالة لمعرفة حالة السيارة الفعلية.",
  },
  de: {
    trust1: "Das Auto verstehen",
    trust1Body: "Verständliche Zustandsberichte.",
    trust2: "Die Kosten kennen",
    trust2Body: "Ein detailliertes Angebot bis zum Hafen.",
    trust3: "Informiert bleiben",
    trust3Body: "Von der ersten Frage bis zur Abfahrt.",
    noResults: "Keine passenden Autos. Passen Sie die Filter an.",
    step1Body: "Fahrzeuge und Details entdecken.",
    step2Body: "Hafen wählen und Kosten verstehen.",
    step3Body: "Inspektion anfragen oder Verkäufer fragen.",
    step4Body: "Alle Schritte im Konto verfolgen.",
    serviceBody:
      "Antworten vor Ihrer Entscheidung. Beide Services sind unabhängig vom Autokauf.",
    faq: "Gute Fragen. Klare Antworten.",
    faq1: "Was enthält mein Angebot?",
    faq1a:
      "Fahrzeug, 200 $ Inlandstransport, 100 $ Vermittlung, gewählte Extras und verfügbare Fracht. Einfuhrabgaben, Zielkosten und Versicherung sind ohne Vereinbarung ausgeschlossen.",
    faq2: "Kann ich vor dem Kauf prüfen lassen?",
    faq2a:
      "Die unabhängige Inspektion kostet 250 $. Eine Telefonanfrage für 30 $ umfasst bis zu 10 Fragen. Bedingungen werden vor Zahlung bestätigt.",
    faq3: "Warum fehlt bei manchen Autos die 3D-Ansicht?",
    faq3a:
      "Die Schaltfläche erscheint nur bei ausreichenden Fotos und einem vorbereiteten, freigegebenen Modell. Originalfotos bleiben Standard. Für Demoautos gibt es noch keine freigegebenen Modelle.",
    footer: "Durchdachte Wege. Beginnend in Korea.",
    illustrative:
      "KI-Illustration für diese Demo. Kein Foto eines zum Verkauf stehenden Autos.",
    sampleReport: "Beispielbericht · fiktive Daten",
    repaired: "Beispiel: Reparatur eines Außenblechs vermerkt",
    noRepair: "Keine Reparatur im Beispieldokument vermerkt",
    translationNote:
      "Strukturierter Referenzbericht. Keine verifizierte Inspektion eines echten Fahrzeugs.",
    quoteSubtitle: "Wählen Sie Ihren Hafen für die Aufschlüsselung.",
    exclusions:
      "Ohne Einfuhrabgaben, Zielgebühren, Versicherung und örtliche Lieferung. Verfügbarkeit und endgültige Bestätigung vorbehalten.",
    error: "Ein Fehler ist aufgetreten. Bitte erneut versuchen.",
    emailPending:
      "Angebot gespeichert. E-Mail-Versand ist noch nicht eingerichtet.",
    emailSent: "Ihr Angebot wurde gesendet.",
    loginNeeded: "Melden Sie sich zum Speichern und Verfolgen an.",
    modelNote:
      "Fotobasiertes Referenzmodell. Maßgeblich sind Originalfotos und Zustandsbericht.",
  },
  pl: {
    trust1: "Poznaj samochód",
    trust1Body: "Zrozumiałe raporty stanu.",
    trust2: "Poznaj koszty",
    trust2Body: "Szczegółowa wycena do portu.",
    trust3: "Bądź na bieżąco",
    trust3Body: "Od pierwszego pytania do wypłynięcia.",
    inventoryBody: "Poznaj kolekcję i znajdź swoje auto.",
    noResults: "Brak pasujących aut. Zmień filtry.",
    destinationBody: "Wybierz cel i poznaj przebieg oraz koszt dostawy.",
    step1Body: "Poznaj pojazdy i ich szczegóły.",
    step2Body: "Wybierz port i sprawdź koszty.",
    step3Body: "Zamów inspekcję lub zapytaj sprzedawcę.",
    step4Body: "Śledź kolejne kroki na koncie.",
    serviceBody:
      "Uzyskaj odpowiedzi przed decyzją. Usługi niezależne od zakupu auta.",
    faq: "Dobre pytania. Jasne odpowiedzi.",
    faq1: "Co obejmuje wycena?",
    faq1a:
      "Pojazd, 200 USD transportu krajowego, 100 USD prowizji, opcje i dostępny fracht. Bez podatków importowych, opłat w kraju docelowym i ubezpieczenia, chyba że uzgodniono inaczej.",
    faq2: "Czy mogę sprawdzić auto przed zakupem?",
    faq2a:
      "Niezależna inspekcja kosztuje 250 USD. Rozmowa za 30 USD obejmuje do 10 pytań. Warunki potwierdzamy przed płatnością.",
    faq3: "Dlaczego nie każde auto ma widok 3D?",
    faq3a:
      "Przycisk jest dostępny tylko przy wystarczających zdjęciach i gotowym, zatwierdzonym modelu. Zdjęcia pozostają widokiem domyślnym. Przykładowe auta nie mają zatwierdzonych modeli.",
    footer: "Przemyślane podróże. Zaczynają się w Korei.",
    illustrative:
      "Ilustracja AI do demonstracji. Nie jest zdjęciem auta na sprzedaż.",
    sampleReport: "Przykładowy raport · fikcyjne dane",
    repaired: "Przykład: odnotowano naprawę panelu nadwozia",
    noRepair: "Brak napraw w przykładowym dokumencie",
    translationNote:
      "Uporządkowany raport przykładowy, nie zweryfikowana inspekcja rzeczywistego auta.",
    quoteSubtitle: "Wybierz port i sprawdź szczegóły.",
    exclusions:
      "Bez cła, opłat w porcie docelowym, ubezpieczenia i lokalnej dostawy. Wymaga potwierdzenia dostępności i końcowej ceny.",
    error: "Wystąpił błąd. Spróbuj ponownie.",
    emailPending: "Zapisano wycenę. Wysyłka e-mail czeka na konfigurację.",
    emailSent: "Wycena została wysłana.",
    loginNeeded: "Zaloguj się, aby zapisywać i śledzić zapytania.",
    modelNote:
      "Model poglądowy ze zdjęć. Stan faktyczny sprawdź na oryginalnych zdjęciach i w raporcie.",
  },
  ro: {
    trust1: "Cunoaște mașina",
    trust1Body: "Rapoarte de stare ușor de înțeles.",
    trust2: "Cunoaște costul",
    trust2Body: "Ofertă detaliată până la port.",
    trust3: "Rămâi informat",
    trust3Body: "De la prima întrebare la plecare.",
    inventoryBody: "Explorează colecția și găsește mașina potrivită.",
    noResults: "Nicio mașină potrivită. Modifică filtrele.",
    destinationBody: "Alege destinația și înțelege traseul și costul.",
    step1Body: "Descoperă vehiculele și detaliile.",
    step2Body: "Alege portul și verifică costurile.",
    step3Body: "Solicită inspecție sau întreabă vânzătorul.",
    step4Body: "Urmărește etapele din cont.",
    serviceBody:
      "Obține răspunsuri înainte de decizie. Servicii independente de achiziție.",
    faq: "Întrebări bune. Răspunsuri clare.",
    faq1: "Ce include oferta?",
    faq1a:
      "Vehiculul, 200 USD transport intern, 100 USD comision, opțiuni și navlul disponibil. Fără taxe de import, costuri la destinație și asigurare, dacă nu se convine altfel.",
    faq2: "Pot inspecta mașina înainte de cumpărare?",
    faq2a:
      "Inspecția independentă costă 250 USD. Solicitarea telefonică de 30 USD include până la 10 întrebări. Condițiile se confirmă înainte de plată.",
    faq3: "De ce unele mașini nu au vedere 3D?",
    faq3a:
      "Butonul apare doar cu fotografii suficiente și un model pregătit și aprobat. Fotografiile rămân implicite. Exemplele nu au încă modele aprobate.",
    footer: "Călătorii alese cu grijă. Începând din Coreea.",
    illustrative:
      "Ilustrație AI pentru demonstrație. Nu este fotografia unei mașini de vânzare.",
    sampleReport: "Raport exemplu · date fictive",
    repaired: "Exemplu: reparație panou exterior înregistrată",
    noRepair: "Nicio reparație în documentul exemplu",
    translationNote:
      "Raport structurat de referință, nu o inspecție verificată a unui vehicul real.",
    quoteSubtitle: "Alege portul pentru detalierea costurilor.",
    exclusions:
      "Fără taxe de import, costuri la destinație, asigurare și livrare locală. Supus disponibilității și confirmării finale.",
    error: "A apărut o eroare. Încearcă din nou.",
    emailPending: "Oferta a fost salvată. E-mailul necesită configurare.",
    emailSent: "Oferta a fost trimisă.",
    loginNeeded: "Autentifică-te pentru a salva și urmări cererile.",
    modelNote:
      "Model orientativ din fotografii. Consultă fotografiile originale și raportul pentru starea reală.",
  },
  uk: {
    trust1: "Знайте своє авто",
    trust1Body: "Зрозумілі звіти про стан.",
    trust2: "Знайте вартість",
    trust2Body: "Детальний розрахунок до вашого порту.",
    trust3: "Будьте в курсі",
    trust3Body: "Від першого запитання до відправлення.",
    inventoryBody: "Перегляньте колекцію та знайдіть своє авто.",
    noResults: "Немає відповідних авто. Змініть фільтри.",
    destinationBody:
      "Оберіть місце призначення й дізнайтеся маршрут та вартість.",
    step1Body: "Перегляньте автомобілі та деталі.",
    step2Body: "Оберіть порт і перегляньте витрати.",
    step3Body: "Замовте огляд або запитайте продавця.",
    step4Body: "Стежте за етапами у своєму кабінеті.",
    serviceBody:
      "Отримайте відповіді перед рішенням. Послуги незалежні від купівлі авто.",
    faq: "Хороші запитання. Чіткі відповіді.",
    faq1: "Що входить до розрахунку?",
    faq1a:
      "Авто, 200 доларів за внутрішню доставку, 100 доларів комісії, опції та доступний фрахт. Імпортні податки, місцеві збори та страхування не включені без окремої домовленості.",
    faq2: "Чи можна оглянути авто до купівлі?",
    faq2a:
      "Незалежний огляд коштує 250 доларів. Телефонний запит за 30 доларів включає до 10 запитань. Умови підтверджуються до оплати.",
    faq3: "Чому не всі авто мають 3D?",
    faq3a:
      "Кнопка з’являється лише за достатніх фото та готової схваленої моделі. Фото залишаються основними. Демонстраційні авто ще не мають схвалених моделей.",
    footer: "Продумані подорожі. Починаються в Кореї.",
    illustrative: "Ілюстрація ШІ для демонстрації. Це не фото авто на продаж.",
    sampleReport: "Приклад звіту · вигадані дані",
    repaired: "Приклад: зафіксовано ремонт зовнішньої панелі",
    noRepair: "Ремонт не зафіксований у прикладі документа",
    translationNote:
      "Структурований приклад звіту, а не підтверджений огляд реального авто.",
    quoteSubtitle: "Оберіть порт для деталізації витрат.",
    exclusions:
      "Без мита, місцевих зборів, страхування та доставки на місці. Залежить від наявності й остаточного підтвердження.",
    error: "Сталася помилка. Спробуйте ще раз.",
    emailPending: "Розрахунок збережено. Надсилання пошти очікує налаштування.",
    emailSent: "Розрахунок надіслано.",
    loginNeeded: "Увійдіть для збереження та відстеження запитів.",
    modelNote:
      "Довідкова модель на основі фото. Реальний стан перевіряйте за оригінальними фото та звітом.",
  },
  tr: {
    trust1: "Aracı tanıyın",
    trust1Body: "Anlaşılır durum raporları.",
    trust2: "Maliyeti bilin",
    trust2Body: "Limanınıza kadar ayrıntılı teklif.",
    trust3: "Haberdar olun",
    trust3Body: "İlk sorudan hareket gününe kadar.",
    inventoryBody: "Koleksiyonu keşfedin, size uygun aracı bulun.",
    noResults: "Eşleşen araç yok. Filtreleri değiştirin.",
    destinationBody: "Varış noktanızı seçin, yolculuğu ve maliyeti öğrenin.",
    step1Body: "Araçları ve detaylarını inceleyin.",
    step2Body: "Limanı seçin, maliyetleri görün.",
    step3Body: "İnceleme isteyin veya satıcıya sorun.",
    step4Body: "Adımları hesabınızdan takip edin.",
    serviceBody:
      "Karar vermeden yanıt alın. Hizmetler araç alımından bağımsızdır.",
    faq: "İyi sorular. Net cevaplar.",
    faq1: "Teklif neleri içerir?",
    faq1a:
      "Araç, 200 USD iç nakliye, 100 USD aracılık, seçenekler ve mevcut navlun. İthalat vergileri, varış giderleri ve sigorta ayrıca anlaşılmadıkça hariçtir.",
    faq2: "Satın almadan inceleme isteyebilir miyim?",
    faq2a:
      "Bağımsız inceleme 250 USD’dir. 30 USD telefon hizmeti en fazla 10 soru içerir. Koşullar ödemeden önce doğrulanır.",
    faq3: "Neden bazı araçların 3D görünümü yok?",
    faq3a:
      "Düğme yalnızca yeterli fotoğrafla hazırlanıp onaylanan modellerde görünür. Fotoğraflar varsayılandır. Demo araçların henüz onaylı modelleri yoktur.",
    footer: "Özenle seçilmiş yolculuklar. Kore’den başlayarak.",
    illustrative:
      "Bu demo için yapay zekâ görseli. Satılık bir aracın fotoğrafı değildir.",
    sampleReport: "Örnek rapor · kurgusal veriler",
    repaired: "Örnek: dış panel onarımı kaydedildi",
    noRepair: "Örnek belgede onarım kaydı yok",
    translationNote:
      "Yapılandırılmış örnek rapor; gerçek aracın doğrulanmış incelemesi değildir.",
    quoteSubtitle: "Detayları görmek için limanınızı seçin.",
    exclusions:
      "İthalat vergileri, varış ücretleri, sigorta ve yerel teslimat hariçtir. Stok ve nihai teyide bağlıdır.",
    error: "Bir hata oluştu. Yeniden deneyin.",
    emailPending: "Teklif kaydedildi. E-posta gönderimi ayar bekliyor.",
    emailSent: "Teklifiniz gönderildi.",
    loginNeeded: "Talepleri kaydetmek ve izlemek için giriş yapın.",
    modelNote:
      "Fotoğrafa dayalı referans model. Gerçek durum için orijinal fotoğrafları ve raporu inceleyin.",
  },
};
for (const [l, values] of Object.entries(copy))
  Object.assign(extras[l], values);
const privacy: Record<string, string> = {
  fr: "Cette démonstration conserve les coordonnées du compte, devis et demandes dans sa base de données. Les mots de passe sont hachés et l’accès opérateur est limité. Aucune donnée bancaire de carte ni suivi publicitaire. Utilisez des informations de test. Le contact du responsable et la durée de conservation doivent être définis avant utilisation réelle.",
  es: "Esta demostración guarda datos de cuenta, cotizaciones y solicitudes en su base de datos. Las contraseñas se almacenan mediante hash y el acceso del operador es restringido. No se guardan tarjetas ni se usan rastreadores publicitarios. Usa datos de prueba. El responsable y la política de conservación deben definirse antes del uso real.",
  pt: "Esta demonstração guarda dados da conta, orçamentos e pedidos na base de dados. As palavras-passe são protegidas por hash e o acesso do operador é limitado. Sem dados de cartão ou rastreadores publicitários. Use dados de teste. O contacto do responsável e a política de conservação precisam de confirmação antes da utilização real.",
  ar: "يحفظ هذا العرض التجريبي بيانات الحساب وعروض الأسعار والطلبات في قاعدة بياناته. كلمات المرور مجزأة والوصول الإداري مقيد. لا تُحفظ بيانات البطاقات ولا تُستخدم أدوات تتبع إعلانية. استخدم بيانات اختبار. يجب تحديد جهة مسؤولية البيانات وسياسة الاحتفاظ قبل الاستخدام الفعلي.",
  de: "Diese Vorschau speichert Kontodaten, Angebote und Anfragen in ihrer Datenbank. Passwörter werden gehasht, Betreiberzugriff ist beschränkt. Keine Kartendaten oder Werbetracker. Bitte Testdaten verwenden. Verantwortlichenkontakt und Aufbewahrungsregeln müssen vor echtem Kundenbetrieb festgelegt werden.",
  pl: "Ta wersja przechowuje dane konta, wyceny i zapytania w bazie. Hasła są haszowane, a dostęp operatora ograniczony. Bez danych kart i śledzenia reklamowego. Używaj danych testowych. Przed rzeczywistym użyciem trzeba ustalić kontakt administratora danych i okres przechowywania.",
  ro: "Această demonstrație stochează datele contului, ofertele și cererile în baza de date. Parolele sunt protejate prin hash, iar accesul operatorului este limitat. Fără date de card sau urmărire publicitară. Folosiți date de test. Responsabilul și perioada de păstrare trebuie stabilite înainte de utilizarea reală.",
  uk: "Демо зберігає дані акаунта, розрахунки та запити в базі. Паролі хешуються, доступ оператора обмежений. Без даних карток і рекламного стеження. Використовуйте тестові дані. Контакт відповідального за дані та строки зберігання слід визначити до реальної роботи.",
  tr: "Bu önizleme hesap bilgilerini, teklifleri ve talepleri veritabanında saklar. Parolalar özetlenir, operatör erişimi sınırlıdır. Kart bilgisi veya reklam takibi kullanılmaz. Test bilgileri kullanın. Gerçek müşteri kullanımından önce veri sorumlusu ve saklama politikası belirlenmelidir.",
};
for (const [l, value] of Object.entries(privacy))
  extras[l].privacyDetail = value;
