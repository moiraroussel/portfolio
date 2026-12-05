document.querySelectorAll(".galerie").forEach((galerie) => {
    const originalBilder = [...galerie.querySelectorAll(":scope > img")];
    const erstesBild = galerie.id === "blickwechsel-plakat-galerie"
        ? galerie.querySelector(".blickwechsel-plakat-cover")
        : originalBilder[0];
    let loopBreite = 0;

    // Die Hover-Kacheln nehmen vergrösserte Ausschnitte aus den drei
    // folgenden Bildern. Das Standbild selbst bleibt liegen.
    const ausschnittGroessen = [12, 18, 24];
    // Je Kachel ein anderer Bildbereich, damit die Ausschnitte tatsächlich
    // unterschiedliche Details der folgenden Bilder anteasern.
    const ausschnittPositionen = [72, 50, 30];
    const ausschnittAbstand = 10;
    const faechertNachLinks = ["prepress-galerie", "london-galerie", "technische-illustration-galerie", "blickwechsel-plakat-galerie"].includes(galerie.id);
    const ausschnitte = ausschnittGroessen.map((prozent, index) => {
        const kachel = document.createElement("div");
        kachel.className = `bildausschnitt bildausschnitt-${index + 1}`;
        kachel.setAttribute("aria-hidden", "true");
        kachel.style.setProperty("--ausschnitt-prozent", `${prozent}%`);
        const ausschnittBild = originalBilder[index + 1] || erstesBild;
        kachel.style.backgroundImage = `url("${ausschnittBild.getAttribute("src")}")`;
        kachel.style.backgroundPosition = `${ausschnittPositionen[index]}% 50%`;
        galerie.appendChild(kachel);
        return kachel;
    });

    const positioniereAusschnitte = () => {
        const rahmen = galerie.getBoundingClientRect();
        const bild = erstesBild.getBoundingClientRect();
        let faecherVersatz = faechertNachLinks ? 0 : ausschnittAbstand;
        ausschnitte.forEach((kachel) => {
            const anteil = parseFloat(kachel.style.getPropertyValue("--ausschnitt-prozent")) / 100;
            const breite = bild.width * anteil;
            const hoehe = bild.height;
            const startkante = faechertNachLinks ? bild.left : bild.right;
            kachel.style.left = `${startkante - rahmen.left + galerie.scrollLeft}px`;
            kachel.style.top = `${bild.top - rahmen.top + galerie.scrollTop}px`;
            kachel.style.width = `${breite}px`;
            kachel.style.height = `${hoehe}px`;
            if (faechertNachLinks) {
                faecherVersatz -= breite + ausschnittAbstand;
                kachel.style.setProperty("--fächer-x", `${faecherVersatz}px`);
            } else {
                kachel.style.setProperty("--fächer-x", `${faecherVersatz}px`);
                faecherVersatz += breite + ausschnittAbstand;
            }
        });
    };

    const positioniereProjektMeta = () => {
        const meta = galerie.querySelector(":scope > .projekt-meta");
        if (!meta) return;
        const rahmen = galerie.getBoundingClientRect();
        const bild = erstesBild.getBoundingClientRect();
        const linksBuendig = ["prepress-galerie", "london-galerie", "technische-illustration-galerie", "blickwechsel-plakat-galerie"].includes(galerie.id);
        meta.classList.toggle("projekt-meta-links", linksBuendig);
        const metaAbstand = 10;
        const fanBreite = bild.width * ausschnittGroessen.reduce((summe, prozent) => summe + prozent, 0) / 100
            + ausschnittAbstand * ausschnitte.length;
        meta.style.left = linksBuendig
            ? `${bild.left - rahmen.left - meta.offsetWidth - metaAbstand}px`
            : `${bild.right - rahmen.left + metaAbstand}px`;
        meta.style.top = `${bild.top - rahmen.top}px`;
        meta.style.height = `${bild.height}px`;
        meta.style.setProperty("--meta-hover-x", `${linksBuendig ? -fanBreite : fanBreite}px`);
    };
    positioniereAusschnitte();
    positioniereProjektMeta();
    document.fonts?.ready.then(positioniereProjektMeta);

    if (galerie.id === "technische-illustration-galerie") {
        const optimiereAusschnitt = async (kachel, bild) => {
            try {
                await bild.decode();
                const canvas = document.createElement("canvas");
                const faktor = Math.min(1, 160 / Math.max(bild.naturalWidth, bild.naturalHeight));
                canvas.width = Math.max(1, Math.round(bild.naturalWidth * faktor));
                canvas.height = Math.max(1, Math.round(bild.naturalHeight * faktor));
                const kontext = canvas.getContext("2d", { willReadFrequently: true });
                kontext.drawImage(bild, 0, 0, canvas.width, canvas.height);

                const kachelRechteck = kachel.getBoundingClientRect();
                const kachelHoehe = erstesBild.getBoundingClientRect().height;
                const seitenverhaeltnis = kachelRechteck.width / kachelHoehe;
                const fensterHoehe = Math.max(1, Math.round(canvas.height / 3));
                const fensterBreite = Math.max(1, Math.min(canvas.width,
                    Math.round(fensterHoehe * seitenverhaeltnis)));
                const pixel = kontext.getImageData(0, 0, canvas.width, canvas.height).data;
                const breite = canvas.width + 1;
                const summen = new Uint32Array(breite * (canvas.height + 1));

                for (let y = 1; y <= canvas.height; y++) {
                    let zeilenSumme = 0;
                    for (let x = 1; x <= canvas.width; x++) {
                        const index = ((y - 1) * canvas.width + x - 1) * 4;
                        const istInhalt = pixel[index + 3] > 24
                            && Math.min(pixel[index], pixel[index + 1], pixel[index + 2]) < 235;
                        zeilenSumme += istInhalt ? 1 : 0;
                        summen[y * breite + x] = summen[(y - 1) * breite + x] + zeilenSumme;
                    }
                }

                const schrittX = Math.max(1, Math.floor((canvas.width - fensterBreite) / 24));
                const schrittY = Math.max(1, Math.floor((canvas.height - fensterHoehe) / 24));
                let bestePunktzahl = -1;
                let besteX = 0;
                let besteY = 0;
                for (let y = 0; y <= canvas.height - fensterHoehe; y += schrittY) {
                    for (let x = 0; x <= canvas.width - fensterBreite; x += schrittX) {
                        const rechts = x + fensterBreite;
                        const unten = y + fensterHoehe;
                        const punktzahl = summen[unten * breite + rechts]
                            - summen[y * breite + rechts]
                            - summen[unten * breite + x]
                            + summen[y * breite + x];
                        if (punktzahl > bestePunktzahl) {
                            bestePunktzahl = punktzahl;
                            besteX = x;
                            besteY = y;
                        }
                    }
                }

                const maxX = canvas.width - fensterBreite;
                const maxY = canvas.height - fensterHoehe;
                const positionX = maxX ? besteX / maxX * 100 : 50;
                const positionY = maxY ? besteY / maxY * 100 : 50;
                kachel.style.backgroundPosition = `${positionX}% ${positionY}%`;
            } catch {
                // Bei nicht auswertbaren Bildern bleibt die Standardposition bestehen.
            }
        };

        ausschnitte.forEach((kachel, index) => {
            const bild = originalBilder[index + 1];
            if (bild) optimiereAusschnitt(kachel, bild);
        });
    }

    window.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse" || galerie.classList.contains("is-open")) return;

        const bild = erstesBild.getBoundingClientRect();
        const bildBreite = ausschnittGroessen.reduce((summe, prozent) => summe + prozent, 0) * bild.width / 100;
        const faecherBreite = bildBreite + ausschnittAbstand * (ausschnitte.length + 1);
        const faecherLinks = faechertNachLinks ? bild.left - faecherBreite : bild.left;
        const faecherRechts = faechertNachLinks ? bild.right : bild.right + faecherBreite;
        const imHoehenbereich = event.clientY >= bild.top && event.clientY <= bild.bottom;
        const ueberStandbild = imHoehenbereich
            && event.clientX >= bild.left
            && event.clientX <= bild.right;
        const ueberFaecher = imHoehenbereich
            && event.clientX >= faecherLinks
            && event.clientX <= faecherRechts;

        if (ueberStandbild && !galerie.classList.contains("is-hovered")) {
            galerie.classList.add("is-hovered");
        } else if (!ueberFaecher) {
            galerie.classList.remove("is-hovered");
        }
    });

    const passeBeschreibungAn = () => {
        const istParisFaechern = galerie.id === "paris-galerie"
            && galerie.querySelector("#leporello_oben:hover");
        if (!galerie.classList.contains("is-open") && !istParisFaechern) return;

        const beschreibungen = galerie.querySelectorAll(":scope > .beschreibung");
        beschreibungen.forEach((beschreibung) => {
            const absatz = beschreibung.querySelector("p");
            const padding = getComputedStyle(beschreibung);
            const verfuegbareHoehe = beschreibung.clientHeight
                - parseFloat(padding.paddingTop)
                - parseFloat(padding.paddingBottom);
            const groessteSchrift = Math.min(72, Math.max(18, window.innerWidth * 0.08));
            let klein = 6;
            let gross = groessteSchrift;

            for (let schritt = 0; schritt < 14; schritt++) {
                const mitte = (klein + gross) / 2;
                absatz.style.fontSize = `${mitte}px`;

                const passtInRahmen = absatz.scrollHeight <= verfuegbareHoehe
                    && absatz.scrollWidth <= absatz.clientWidth + 1;
                if (passtInRahmen) klein = mitte;
                else gross = mitte;
            }

            absatz.style.fontSize = `${klein}px`;
        });
    };

    erstesBild.addEventListener("click", () => {
        if (galerie.classList.contains("is-open")) return;

        const bilder = [...galerie.querySelectorAll(":scope > img, :scope > video, :scope > .beschreibung")];
        const startPositionen = bilder.map((bild) => bild.getBoundingClientRect());

        galerie.classList.add("is-open");
        galerie.classList.remove("is-hovered");
        galerie.scrollLeft = 0;
        passeBeschreibungAn();

        bilder.forEach((bild, index) => {
            const start = startPositionen[index];
            const ende = bild.getBoundingClientRect();
            const animation = bild.animate(
                [
                    { transform: `translate(${start.left - ende.left}px, ${start.top - ende.top}px)` },
                    { transform: "translate(0, 0)" }
                ],
                { duration: 700, easing: "ease-in-out", fill: "both" }
            );
            animation.onfinish = () => animation.cancel();
        });

        const abstand = parseFloat(getComputedStyle(galerie).columnGap) || 0;
        loopBreite = bilder.reduce((summe, bild) => summe + bild.getBoundingClientRect().width, 0)
            + abstand * bilder.length;

        bilder.forEach((bild) => {
            const kopie = bild.cloneNode(true);
            kopie.classList.add("galerie-loop-kopie");
            kopie.removeAttribute("id");
            kopie.setAttribute("aria-hidden", "true");
            galerie.appendChild(kopie);
        });

    });

    if (galerie.id === "paris-galerie") {
        erstesBild.addEventListener("mouseenter", passeBeschreibungAn);
        erstesBild.addEventListener("mouseleave", () => {
            if (galerie.classList.contains("is-open")) return;
            const absatz = galerie.querySelector(":scope > .beschreibung p");
            if (absatz) absatz.style.fontSize = "";
        });
    }

    galerie.addEventListener("wheel", (event) => {
        if (!galerie.classList.contains("is-open")) return;

        event.preventDefault();
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (["prepress-galerie", "london-galerie", "technische-illustration-galerie"].includes(galerie.id)) {
            // row-reverse startet rechts bei 0. Beim ersten Scroll nach rechts
            // wechseln wir nahtlos auf die identische Bildkopie links davon.
            if (galerie.scrollLeft >= 0 && delta > 0) {
                galerie.scrollLeft = -loopBreite + delta;
            } else {
                galerie.scrollLeft += delta;
            }
            if (galerie.scrollLeft >= 0) galerie.scrollLeft -= loopBreite;
            else if (galerie.scrollLeft <= -loopBreite) galerie.scrollLeft += loopBreite;
        } else {
            galerie.scrollLeft += delta;
            if (galerie.scrollLeft >= loopBreite) galerie.scrollLeft -= loopBreite;
            else if (galerie.scrollLeft < 0) galerie.scrollLeft += loopBreite;
        }
    }, { passive: false });

    galerie.addEventListener("mouseleave", () => {
        if (!galerie.classList.contains("is-open")) return;

        const bilder = [...galerie.querySelectorAll(
            ":scope > img:not([aria-hidden='true']), :scope > video:not([aria-hidden='true']), :scope > .beschreibung:not([aria-hidden='true'])"
        )];
        const startPositionen = bilder.map((bild) => bild.getBoundingClientRect());
        galerie.classList.remove("is-open");
        const absatz = galerie.querySelector(":scope > .beschreibung p");
        if (absatz) absatz.style.fontSize = "";
        galerie.querySelectorAll(":scope > .galerie-loop-kopie").forEach((bild) => bild.remove());
        galerie.scrollLeft = 0;

        requestAnimationFrame(() => {
            bilder.forEach((bild, index) => {
                const start = startPositionen[index];
                const ende = bild.getBoundingClientRect();
                const animation = bild.animate(
                    [
                        { transform: `translate(${start.left - ende.left}px, ${start.top - ende.top}px)` },
                        { transform: "translate(0, 0)" }
                    ],
                    { duration: 700, easing: "ease-in-out", fill: "both" }
                );
                animation.onfinish = () => animation.cancel();
            });
        });
    });

    window.addEventListener("resize", passeBeschreibungAn);
    window.addEventListener("resize", positioniereAusschnitte);
    window.addEventListener("resize", positioniereProjektMeta);
    erstesBild.addEventListener("load", positioniereAusschnitte);
    erstesBild.addEventListener("load", positioniereProjektMeta);
});
