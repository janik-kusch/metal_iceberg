const title = "Under The Surface Of Metal";
const subtitle = "A deep dive into my music genres";


function createSpan(innerHTML, css_class){
    const span = document.createElement("span");
    span.style = css_class;
    span.innerHTML = innerHTML;
    return span;
}

function initTitle() {
    const box = document.querySelector(".title-box");
    box.replaceChildren(); 
    let delay = 0;
    for (let c of title) {
        box.append(createSpan((c == " ") ? "&nbsp" : c, "animation-delay: " + delay + "s;"));
        delay += 0.18;
    }

    const subbox = document.querySelector(".subtitle-box");
    subbox.replaceChildren(); 
    delay = 0;
    for (let c of subtitle) {
        subbox.append(createSpan((c == " ") ? "&nbsp" : c, "animation-delay: " + delay + "s;"));
        delay += 0.18;
    }
}


function init() {
    initTitle();
}


init();