from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
import json, os
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}"
out=ROOT/"qa-resultados";out.mkdir(exist_ok=True)
results=[]
with sync_playwright() as p:
    for engine in ("chromium","webkit"):
        browser=getattr(p,engine).launch()
        for width in (320,390,768,1024,1440,1920):
            page=browser.new_page(viewport={"width":width,"height":844})
            errors=[];bad=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("response",lambda r:bad.append(r.url) if r.status>=400 and r.url.startswith(base) else None)
            page.add_init_script("window.__PULFROX_QA_NORMAL=true")
            page.goto(base+"/index.html");page.wait_for_timeout(350)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(engine,width,"overflow")
            for sel in (".talk",".actions .fast",".actions .secondary",".reach .fast","#gmail-direct"):
                assert page.locator(sel).is_visible(),(engine,width,sel)
            assert page.locator("[data-service-card]").count()==7
            assert page.locator("#quote-extra").count()==0
            plan_terms=page.locator(".tier-bottom").text_content()
            assert all(t in plan_terms for t in ("Antes de 4 mensualidades", "De 4 a 11 mensualidades pagadas", "S/80 adicionales", "Desde 12 mensualidades pagadas", "sin anualidad aparte"))
            assert page.locator(".tier-bottom a").get_attribute("data-mode")=="Plan mensual"
            assert page.locator("text=Los carritos de demostración muestran una experiencia simulada").count()==1
            assert page.locator(".services .textlink").count()==6
            page.locator('.services [data-service="Catálogo digital"]').click()
            assert page.locator("#service").input_value()=="Catálogo digital"
            assert "Catálogo digital" in unquote(page.locator(".reach .fast").get_attribute("href"))
            page.locator("#details").fill("Prueba sin envío")
            page.locator("#quote button[type=submit]").click()
            assert "Prueba sin envío" in page.locator("#message").input_value()
            page.locator("#message").fill("Prueba editada")
            assert "Prueba editada" in unquote(page.locator("#send-gmail").get_attribute("href"))

            page.keyboard.press("Escape")
            # PULFROX: verify the quote estimates, modality and channel draft.
            assert page.locator("#quote-count").is_visible()
            assert page.locator("#quote-count").input_value()==""
            assert "Confirma la cantidad aproximada" in page.locator("#quote-estimate").inner_text()
            page.locator("#quote-count").select_option("10")
            assert "S/150" in page.locator("#quote-estimate").inner_text()
            page.locator("#quote-count").select_option("11")
            assert "Más de 10 productos" in page.locator("#quote-estimate").inner_text()
            page.locator("#service").select_option("Página web básica")
            assert not page.locator("#quote-count").is_visible()
            page.locator("#mode").select_option("Pago único")
            assert "S/200" in page.locator("#quote-estimate").inner_text()
            page.locator("#mode").select_option("Plan mensual")
            est=page.locator("#quote-estimate").inner_text()
            assert all(amount in est for amount in ("S/170","S/320","S/720","S/600"))
            page.locator("#quote button[type=submit]").click()
            msg=page.locator("#message").input_value()
            assert "Estimado orientativo" in msg and "PULFROX" in msg and "S/320" in msg
            assert "Extras:" not in msg and "Productos:" not in msg
            assert "S/320" in unquote(page.locator("#send-wa").get_attribute("href"))
            assert "Consulta PULFROX" in unquote(page.locator("#send-gmail").get_attribute("href"))
            page.keyboard.press("Escape")
            page.locator("#service").select_option("Menú digital PDF con QR")
            assert page.locator("#mode").input_value()=="Pago único"
            assert page.locator('#mode option[value="Plan mensual"], #mode option:has-text("Plan mensual")').last.is_disabled()
            assert "S/50" in page.locator("#quote-estimate").inner_text()
            page.locator("#service").select_option("Menú interactivo con QR")
            assert page.locator("#mode").input_value()=="Pago único"
            assert page.locator('#mode option:has-text("Plan mensual")').is_disabled()
            assert "S/70" in page.locator("#quote-estimate").inner_text()
            page.locator("#quote button[type=submit]").click()
            assert "Menú interactivo con QR" in page.locator("#message").input_value()
            assert "S/70" in unquote(page.locator("#send-wa").get_attribute("href"))
            page.keyboard.press("Escape")
            page.locator("#quote button[type=reset]").click()
            page.wait_for_timeout(100)
            assert page.locator("#service").input_value()==""
            page.locator("#motion").click()
            assert page.locator("#motion").get_attribute("aria-pressed")=="true"
            page.locator('[data-to="0"]').click()
            page.locator('[data-step="1"]').click()
            assert "chifa/index.html" in page.locator(".piece:visible").get_attribute("href")
            assert page.locator(".piece").count()==4 and page.locator("[data-to]").count()==4
            assert "Cartas digitales" in page.locator(".piece:visible .scene-category").inner_text()
            page.locator('[data-step="1"]').click()
            assert "catalogo.html" in page.locator(".piece:visible").get_attribute("href")
            page.locator('[data-step="1"]').click()
            assert "web.html" in page.locator(".piece:visible").get_attribute("href")
            page.locator('[data-step="1"]').click()
            assert "altura.html" in page.locator(".piece:visible").get_attribute("href")
            page.locator("#motion").click()
            assert page.locator("#motion").get_attribute("aria-pressed")=="false"
            # The PDF + QR example is designed for mobile, even on desktop hosts.
            page.locator('[data-project="0"]').click()
            page.locator('[data-format="desktop"]').click()
            assert page.locator('[data-format="desktop"]').is_visible()
            page.locator('[data-project="5"]').click()
            assert page.locator('[data-format="desktop"]').is_hidden()
            assert page.locator('[data-format="mobile"]').get_attribute("aria-pressed")=="true"
            assert "mobile" in page.locator("#viewer").get_attribute("class")
            assert "menu-qr.html" in page.locator("#viewer iframe").get_attribute("src")
            page.locator('[data-project="1"]').click()
            assert page.locator('[data-format="desktop"]').is_visible()
            assert page.locator('[data-format="desktop"]').get_attribute("aria-pressed")=="true"
            assert "mobile" not in page.locator("#viewer").get_attribute("class")
            assert "chifa/index.html" in page.locator("#viewer iframe").get_attribute("src")
            assert page.locator(".work:visible a[href=\"demos/ejemplos/chifa/index.html\"]").is_visible()
            assert page.locator("[data-project]").count()==7
            assert page.locator("a[href=\"demos/ejemplos/burgers/index.html\"]").count()==0
            page.locator('[data-project="6"]').click()
            assert "menu-web-qr.html" in page.locator("#viewer iframe").get_attribute("src")
            assert page.locator(".work:visible a[href=\"demos/ejemplos/menu-web-qr.html\"]").is_visible()
            assert page.locator('[data-format="desktop"]').is_visible()
            page.locator('[data-format="mobile"]').click()
            assert "mobile" in page.locator("#viewer").get_attribute("class")
            assert not errors,(engine,width,errors)
            assert not bad,(engine,width,bad)
            results.append({"engine":engine,"width":width,"passed":True})
            if width in (390,1440):
                page.goto(base+"/index.html")
                page.locator("#viewer").scroll_into_view_if_needed()
                page.locator("#viewer iframe").wait_for(state="attached")
                page.frame_locator("#viewer iframe").locator("body").wait_for()
                page.wait_for_timeout(500)
                page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
                page.screenshot(path=str(out/f"{engine}-{width}.png"),full_page=True,animations="disabled")
            page.close()
        page=browser.new_page(java_script_enabled=False,viewport={"width":390,"height":844})
        page.goto(base+"/index.html")
        assert page.locator(".reach .fast").is_visible() and page.locator("#gmail-direct").is_visible()
        assert page.locator("#nav a").first.is_visible()
        page.close()
        for demo in ("altura.html","menu-qr.html","basica.html","carta.html","web.html","catalogo.html"):
            page=browser.new_page(viewport={"width":390,"height":844})
            page.add_init_script("window.__PULFROX_QA_NORMAL=true")
            assert page.goto(base+"/demos/ejemplos/"+demo).ok
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),demo
            page.locator('a[href*="?servicio="]').click()
            assert page.locator("#service").input_value()
            assert page.locator("#service").input_value() in unquote(page.locator(".reach .fast").get_attribute("href"))
            page.close()
        # Approved QR demo: fixed original Drive URL, accessible modal and exact static files.
        for width in (390,1440):
            qrpage=browser.new_page(viewport={"width":width,"height":844})
            assert qrpage.goto(base+"/demos/ejemplos/menu-qr.html").ok
            assert qrpage.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            expected="https://drive.google.com/file/d/1YxM5uBVhtOjgwUFRtvLgQGeKKJg-9ciV/view?usp=drivesdk"
            assert qrpage.locator("a.cta").first.get_attribute("href")==expected
            qrpage.locator('[data-open="qr"]').click()
            assert qrpage.locator("#qr").is_visible()
            assert qrpage.locator("#qr img").evaluate("e=>e.complete && e.naturalWidth>0")
            qrpage.locator("#qr .close").click()
            qrpage.locator('[data-open="print"]').click()
            assert qrpage.locator("#print").is_visible()
            assert qrpage.locator("#print a").get_attribute("download")=="PULFROX_QR_IMPRIMIBLE_A4.pdf"
            qrpage.locator("#print .close").click()
            assert qrpage.locator(".more a[download]").count()==2
            qrpage.close()
        # The S/55 menu uses a different production website and separate QR files.
        for width in (390,1440):
            qrpage=browser.new_page(viewport={"width":width,"height":844})
            # Keep local QA deterministic; the public menu has its own production smoke check.
            qrpage.route("https://pulfrox-burgers.pages.dev/**", lambda route: route.fulfill(status=200, content_type="text/html", body="<html><body>Vista del menú web</body></html>"))
            assert qrpage.goto(base+"/demos/ejemplos/menu-web-qr.html").ok
            assert qrpage.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            expected="https://pulfrox-burgers.pages.dev/"
            assert qrpage.locator("a.cta").first.get_attribute("href")==expected
            assert qrpage.locator(".phone iframe").get_attribute("src")==expected+"#hamburguesas"
            qrpage.locator('[data-open="qr"]').click()
            assert qrpage.locator("#qr").is_visible()
            assert qrpage.locator("#qr img").evaluate("e=>e.complete && e.naturalWidth>0")
            assert qrpage.locator("#qr a").get_attribute("download")=="PULFROX_QR_MENU_WEB.png"
            qrpage.locator("#qr .close").click()
            qrpage.locator('[data-open="print"]').click()
            assert qrpage.locator("#print").is_visible()
            assert qrpage.locator("#print img").evaluate("e=>e.complete && e.naturalWidth>0")
            assert qrpage.locator("#print a").get_attribute("download")=="PULFROX_QR_MENU_WEB_IMPRIMIBLE_A4.pdf"
            qrpage.locator("#print .close").click()
            assert qrpage.locator(".more a[download]").count()==2
            qrpage.close()
        # Approved Burgers demo: static hero, autonomous reveal, labels and local cart.
        for width in (390,1440):
            page=browser.new_page(viewport={"width":width,"height":844})
            errors=[];bad=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("response",lambda r:bad.append(r.url) if r.status>=400 and r.url.startswith(base) else None)
            assert page.goto(base+"/demos/ejemplos/burgers/index.html").ok
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            assert page.locator("#hero-burger .ingredient-layer").count()==7
            assert page.locator("#burger-stage .ingredient-layer").count()==7
            page.locator("#burger-stage").scroll_into_view_if_needed()
            page.wait_for_function("document.querySelector('#burger-stage').classList.contains('show-labels')",timeout=8000)
            assert not page.locator("#hero-burger").evaluate("e=>e.classList.contains('is-exploded')")
            assert page.locator("#burger-stage .ingredient-label[aria-hidden=false]").count()==7
            page.locator("#burger-stage [data-ingredient='2']").click()
            assert "Tomate" in page.locator("#ingredient-name").inner_text()
            page.locator("#replay-ingredients").click()
            page.wait_for_function("document.querySelector('#burger-stage').classList.contains('show-labels')",timeout=8000)
            page.locator("[data-add=clasica]").click()
            page.locator("[data-add=doble]").click()
            page.locator("#open-cart").click()
            assert page.locator("#cart-total").inner_text()=="S/ 35.00"
            page.locator("#clear-cart").click()
            assert page.locator("#cart-total").inner_text()=="S/ 0.00"
            assert not errors,(engine,width,errors)
            assert not bad,(engine,width,bad)
            page.close()
        # Chifa: menu and carta share the cart; included entries cost zero.
        for width in (390,1440):
            page=browser.new_page(viewport={"width":width,"height":844})
            errors=[];bad=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("response",lambda r:bad.append(r.url) if r.status>=400 and r.url.startswith(base) else None)
            assert page.goto(base+"/demos/ejemplos/chifa/index.html").ok
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            assert page.locator(".mode-switch button").count()==2
            assert page.locator("#carta").is_visible()
            assert page.locator('.mode-switch button[data-mode="menu"]').get_attribute("aria-pressed")=="true"
            assert page.locator(".product img[src]").count()==85
            assert page.locator(".product:visible").count()==73
            if page.locator("#category-select").is_visible():
                page.locator("#category-select").select_option("arroz-chaufa")
            else:
                page.locator('button[data-category="arroz-chaufa"]').click()
            assert page.locator(".product:visible").count()==6
            page.locator('[data-add="m-arroz-chaufa-1"]').click()
            page.locator('[data-entry-option="none"]').click()
            assert page.locator("#custom-total").inner_text()=="S/ 16.00"
            page.locator('[data-entry-option="sopa"]').click()
            assert page.locator("#custom-total").inner_text()=="S/ 16.00"
            assert page.locator('[data-entry-option="sopa"]').get_attribute("aria-pressed")=="true"
            page.locator('[data-entry-option="wantan"]').click()
            assert page.locator('[data-entry-option="wantan"]').get_attribute("aria-pressed")=="true"
            assert page.locator("#custom-total").inner_text()=="S/ 16.00"
            page.locator('[data-entry-option="sopa"]').click()
            page.locator("#qty-plus").click()
            page.locator("#split-entries").check()
            page.locator("#portion-0").select_option("sopa")
            page.locator("#portion-1").select_option("wantan")
            page.locator("#aji").check()
            page.locator("#limon").check()
            page.locator("#comment").fill("Sin cebolla")
            assert page.locator("#custom-total").inner_text()=="S/ 32.00"
            page.locator("#save-item").click()
            page.locator('button[data-mode="carta"]').click()
            assert page.locator(".product:visible").count()==12
            page.locator("#search").fill("wantan")
            assert page.locator(".product:visible").count()==2
            page.locator("#clear-search").click()
            if page.locator("#taste-select").is_visible():
                page.locator("#taste-select").select_option("dulce")
            else:
                page.locator('button[data-taste="dulce"]').click()
            assert page.locator(".product:visible").count()==3
            if page.locator("#taste-select").is_visible():
                page.locator("#taste-select").select_option("todos")
                page.locator("#category-select").select_option("sopas")
            else:
                page.locator('button[data-taste="todos"]').click()
                page.locator('button[data-category="sopas"]').click()
            assert page.locator(".product:visible").count()==2
            page.locator('[data-add="04"]').click()
            assert not page.locator("#entry-field").is_visible()
            assert page.locator("#custom-total").inner_text()=="S/ 12.00"
            page.locator("#save-item").click()
            page.locator("#cart-open").click()
            assert page.locator("#cart-total").inner_text()=="S/ 44.00"
            assert page.locator(".cart-group-title").count()==2
            assert page.locator(".cart-line").count()==3
            page.locator('[data-bulk="none"]').click()
            assert page.locator("#cart-total").inner_text()=="S/ 44.00"
            page.locator("#service-mode").select_option("llevar")
            page.locator("#cutlery").check()
            page.locator("#show-summary").click()
            summary=page.locator("#summary-text").input_value()
            assert all(x in summary for x in ("Sin cebolla","Cubiertos: Sí","Sin entrada","Para llevar","S/ 44.00","No es un pedido real."))
            for _ in range(3):
                page.locator('[data-action="remove"]').first.click()
            assert page.locator("#cart-empty").is_visible()
            # Owner's actual scenario: five tipakay, two with sauce on the side.
            page.locator('[data-close="cart-dialog"]').first.click()
            if page.locator("#category-select").is_visible():
                page.locator("#category-select").select_option("todos")
            else:
                page.locator('button[data-category="todos"]').click()
            page.locator("#search").fill("tipakay")
            assert page.locator(".product:visible").count()==1
            page.locator('[data-add="06"]').click()
            page.locator("#quantity").fill("5")
            page.locator("#comment").fill("2 con salsa aparte")
            assert page.locator("#custom-total").inner_text()=="S/ 110.00"
            page.locator("#save-item").click()
            page.locator("#cart-open").click()
            page.locator("#service-mode").select_option("mesa")
            page.locator("#table-number").fill("04")
            page.locator("#show-summary").click()
            summary=page.locator("#summary-text").input_value()
            assert "5 × Pollo tipakay — S/ 110.00" in summary
            assert summary.count("(2 con salsa aparte)")==1
            assert "Mesa: 04" in summary
            assert unquote(page.locator("#share-whatsapp").get_attribute("href")).split("?text=",1)[1]==summary
            page.locator('[data-action="remove"]').first.click()
            assert page.locator("#cart-empty").is_visible()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            assert not errors,(engine,width,errors)
            assert not bad,(engine,width,bad)
            page.close()
        # Campaign-specific checks at representative desktop and mobile sizes.
        for width in (320,390,1440):
            page=browser.new_page(viewport={"width":width,"height":844})
            errors=[];bad=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("response",lambda r:bad.append(r.url) if r.status>=400 and r.url.startswith(base) else None)
            page.goto(base+"/index.html")
            dialog=page.locator("#launch-dialog")
            assert dialog.is_visible(),(engine,width,"dialog")
            assert "¡la campaña ya comenzó!" in dialog.text_content().lower()
            assert "Del 1 al 15" not in dialog.inner_text()
            assert "no vigente" not in dialog.inner_text()
            assert dialog.locator(".launch-card").count()==5
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(engine,width,"campaign viewport overflow")
            assert dialog.evaluate("d=>d.scrollWidth<=d.clientWidth+1"),(engine,width,"campaign dialog overflow")
            for link,price in zip(dialog.locator(".launch-card-link").all(),("S/40","S/55","S/90","S/120","S/120")):
                href=unquote(link.get_attribute("href"))
                assert "51902707751" in href and price in href
            page.screenshot(path=str(out/f"campana-{engine}-{width}.png"),animations="disabled")
            page.get_by_role("button",name="Cerrar promoción").click()
            assert not dialog.is_visible()
            page.wait_for_function("localStorage.getItem('pulfrox:launch2027:live-closed')!==null")
            page.reload()
            assert not page.locator("#launch-dialog").is_visible()
            assert page.locator("#servicios .service-tile:has(.launch-prices)").count()==5
            assert page.locator("#novedades").count()==1
            assert page.locator("#real-projects").is_hidden()
            page.locator("#servicios").scroll_into_view_if_needed()
            page.screenshot(path=str(out/f"catalogo-{engine}-{width}.png"),animations="disabled")
            if width in (390,1440):
                page.locator("#viewer").scroll_into_view_if_needed()
                page.locator("#viewer iframe").wait_for(state="attached")
                page.frame_locator("#viewer iframe").locator("body").wait_for()
                page.wait_for_timeout(500)
                assert page.locator(".floating").is_visible()
                page.screenshot(path=str(out/f"portafolio-{engine}-{width}.png"),animations="disabled")
                page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
                page.screenshot(path=str(out/f"completa-ofertas-{engine}-{width}.png"),full_page=True,animations="disabled")
            assert page.locator("main > section").count()==7
            page.locator("#service").select_option("Página web básica")
            page.locator("#mode").select_option("Pago único")
            assert "desde S/120" in page.locator("#quote-estimate").inner_text()
            page.locator("#mode").select_option("Plan mensual")
            assert all(x in page.locator("#quote-estimate").inner_text() for x in ("S/50/mes","S/170","S/320"))
            page.locator("#service").select_option("Menú digital PDF con QR")
            assert "S/40" in page.locator("#quote-estimate").inner_text()
            page.locator("#service").select_option("Menú interactivo con QR")
            assert page.locator("#mode").input_value()=="Pago único"
            assert "S/55" in page.locator("#quote-estimate").inner_text()
            page.locator("#quote button[type=submit]").click()
            assert "Menú interactivo con QR" in page.locator("#message").input_value()
            assert "S/55" in unquote(page.locator("#send-wa").get_attribute("href"))
            assert "pulfrox@gmail.com" in unquote(page.locator("#send-gmail").get_attribute("href"))
            page.keyboard.press("Escape")
            assert not errors,(engine,width,errors)
            assert not bad,(engine,width,bad)
            results.append({"engine":engine,"width":width,"campaign":True,"passed":True})
            page.close()
        browser.close()
assert (ROOT/"demos/ejemplos/menu-demo.pdf").read_bytes().startswith(b"%PDF-")
(out/"results.json").write_text(json.dumps(results,indent=2))
print(json.dumps(results))


