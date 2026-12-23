# Happy Meal

Hôm nay ăn gì? Mở trang này ra, hai đứa khỏi cãi nhau.

**Mở trang:** https://thanhlampro1012.github.io/Meal-Happy/

![Bìa Happy Meal: mấy tấm bảng hiệu vẽ tay của quán ăn Sài Gòn](docs/og-cover.jpg)

184 quán ở Quận 1, Quận 3, Quận 5, Gò Vấp và Tân Bình, mỗi quán một tấm bảng hiệu vẽ tay như ngoài phố. Dùng được trên điện thoại lẫn máy tính, đã mở một lần thì mất mạng vẫn xem được.

## Dùng thế nào

- **Tìm quán.** Đọc câu "Hai đứa cầm theo … , đi …, muốn …" rồi bấm vào chỗ gạch chân để đổi. Hoặc bấm thẳng món đang thèm. Gõ không dấu cũng tìm ra.
- **Chọn giúp.** Vuốt vòng quay gỗ để nó quyết. Hoặc chơi *Hai đứa cùng chọn*: mỗi người lướt chín món, trang chỉ hiện món cả hai cùng thèm.
- **Sổ ăn.** Quán để dành, món ruột, ghi chú và ảnh tự chụp.
- **Lịch hẹn.** Viết phiếu hẹn có giờ và quán, bấm **Rủ đi** để gửi một đường link cho người kia. Đi về thì đóng dấu và ghi lại một câu.
- **So quán.** Đặt hai hoặc ba quán lên bàn cân.

## Dữ liệu của bạn nằm ở đâu

Trong trình duyệt của bạn. Muốn dùng trên hai máy thì vào **Cài đặt**, đăng nhập Google ở cả hai máy bằng cùng tài khoản, đợi hiện chữ đã lưu rồi hãy đóng. Ảnh tự chụp không đồng bộ; chuyển ảnh bằng tệp sao lưu cũng ở trang đó.

Link rủ đi chứa toàn bộ phiếu hẹn ngay trong địa chỉ, không gửi lên máy chủ nào. Ai có link thì đọc được phiếu.

## Về thông tin quán

Giá là mức ước chừng cho một người. Quán có thể đổi giá, đổi giờ hoặc dời chỗ, nên bấm **Chỉ đường** xem Google Maps trước khi đi. Mỗi quán đều ghi nguồn và ngày xem lại. Sáu quán có ảnh thật, [nguồn ảnh ở đây](docs/PHOTO_SOURCES.md); các quán còn lại dùng bảng hiệu do trang tự vẽ, không phải bảng thật của quán.

## Cho người viết code

Trang đang chạy là thư mục `docs/`: HTML, CSS và JavaScript thuần, không cần build.

```bash
npx serve docs
node --test tests/pages-interactions.test.mjs tests/firebase-sync.test.mjs tests/catalog-five-districts.test.mjs
```

| Tệp | Việc |
| --- | --- |
| `docs/index.html` | Khung trang, hình vẽ món ăn và toàn bộ logic |
| `docs/style.css` | Giao diện sáng và tối |
| `docs/catalog.json` | 184 quán |
| `docs/firebase-sync.js` | Đăng nhập Google và đồng bộ |
| `docs/sw.js` | Chạy khi mất mạng |
| `app/` | Bản có máy chủ riêng, [tài liệu riêng](app/README.md) |

Đẩy lên `main` là GitHub Actions tự kiểm tra rồi đăng. Phông chữ Anton, Lobster và Barlow Semi Condensed dùng theo giấy phép OFL, xem `docs/fonts/LICENSE.txt`.
