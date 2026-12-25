// Prints the receipt exactly as shown on screen. outerHTML (not innerHTML) is
// required: the receipt's font, size and width live on the root element itself.
const printReceiptElement = (element) => {
  if (!element) return;

  const win = window.open("", "", "width=800,height=600");
  if (!win) return;

  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt</title>
        <style>
          @page { size: auto; margin: 0; }
          * { box-sizing: border-box; }
          body { margin: 0; padding: 3mm 0; }
          /* 72mm = printable width of an 80mm thermal roll */
          .receipt-print > div { width: 72mm !important; max-width: 100%; }
          .receipt-item { break-inside: avoid; }
        </style>
      </head>
      <body>
        <div class="receipt-print">${element.outerHTML}</div>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    win.close();
  }, 500);
};

export default printReceiptElement;
