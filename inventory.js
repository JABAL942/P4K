// Read from search results for the dealer's CarZing and VehiSales listings on 2026-12-24.
// Not confirmed with the dealer: check price, miles and availability before launch.
// type: sedan | suv | truck | van. about: true means the source rounded the miles.
// Leave out price or miles when unknown: the page then says "Call for price" and hides the payment estimate.
// photo is optional. Without one, the page shows a plate with the model name.
// Edits made in the dealer desk are stored apart from this file and sit on top of it.
const CARS = [
  // The Escalade was told to us directly, not seen in a listing. Needs price, miles, trim and a real photo: this one is AI-generated.
  { year: 2018, make: "Cadillac", model: "Escalade", type: "suv", photo: "photos/escalade-small.webp", label: "Illustration" },
  { year: 2021, make: "Toyota", model: "Camry XSE", type: "sedan", miles: 81958, price: 19495, photo: "photos/camry-xse.webp", label: "Stock photo" },
  { year: 2022, make: "Chevrolet", model: "Silverado LTD RST", type: "truck", miles: 39000, about: true, price: 35995, photo: "photos/silverado.webp", label: "Stock photo" },
  { year: 2017, make: "Honda", model: "Accord Sport", type: "sedan", miles: 133400, price: 11995, photo: "photos/accord-2017.webp", label: "Stock photo" },
  { year: 2018, make: "Honda", model: "Civic EX-L", type: "sedan", miles: 81989, price: 13995, photo: "photos/civic.webp", label: "Stock photo" },
  { year: 2022, make: "Toyota", model: "Camry SE", type: "sedan", miles: 88630, price: 19495, photo: "photos/camry-se.webp", label: "Stock photo" },
  { year: 2021, make: "Toyota", model: "Camry LE", type: "sedan", miles: 124709, price: 16295, photo: "photos/camry-le.webp", label: "Stock photo" },
  { year: 2020, make: "Toyota", model: "Camry SE Nightshade", type: "sedan", miles: 91743, price: 15295, photo: "photos/camry-small.webp", label: "Stock photo" },
  { year: 2012, make: "Honda", model: "Accord LX-P", type: "sedan", miles: 121955, price: 7795, photo: "photos/accord-2012.webp", label: "Stock photo" },
  { year: 2021, make: "Toyota", model: "Corolla SE Nightshade", type: "sedan", miles: 71147, price: 14995, photo: "photos/corolla.webp", label: "Stock photo, earlier body" },
  { year: 2019, make: "Ford", model: "Explorer Limited", type: "suv", miles: 129179, price: 12995 },
  { year: 2018, make: "Toyota", model: "Sienna XLE Premium", type: "van", miles: 87000, about: true, price: 17995 },
  { year: 2011, make: "Toyota", model: "Avalon Limited", type: "sedan", miles: 95328, price: 9995 },
  { year: 2017, make: "Kia", model: "Forte LX", type: "sedan", miles: 103845, price: 6495 }
];
