import { Link } from "react-router-dom";
import VehiclePhotoGallery from "./VehiclePhotoGallery";

function getVehicleNarrative(vehicle) {
  const slug = vehicle?.slug ?? "";
  const seatCount = vehicle?.seatCount ?? 0;

  const bySlug = {
    santafe: {
      fit: {
        summary: "Gia đình đi tỉnh, đón sân bay và lịch công tác cần xe êm, gọn và dễ lên xuống.",
        points: [
          {
            title: "Chuyến đi gia đình",
            body: "Hợp với nhà có người lớn tuổi hoặc trẻ nhỏ vì khoang ngồi dễ chịu, lên xe gọn và không quá cao."
          },
          {
            title: "Đón tiễn sân bay",
            body: "Dòng xe này phù hợp các lịch đón tiễn cần đúng giờ, ít khách nhưng vẫn có chỗ cho hành lý cơ bản."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên sự riêng tư, khoang ngồi thoải mái và lịch trình rõ từ đầu.",
        points: [
          {
            title: "Diện mạo chỉn chu khi đi công tác",
            body: "Khi cần đưa đón đối tác hoặc đi họp trong ngày, xe giữ được cảm giác lịch sự và nghiêm túc."
          },
          {
            title: "Linh hoạt với lịch có nhiều điểm dừng",
            body: "Dễ đi nội thành, liên huyện hoặc các lịch trình có vài điểm dừng mà vẫn giữ nhịp chuyến gọn."
          }
        ]
      }
    },
    "vinfat-lux-a2-0": {
      fit: {
        summary: "Đưa đón khách riêng, đi công việc trong ngày và những lịch cần xe 4 chỗ nhìn gọn gàng.",
        points: [
          {
            title: "Đưa đón đối tác và khách riêng",
            body: "Phù hợp những chuyến cần hình ảnh chỉn chu, nhất là đưa đón đối tác hoặc khách cá nhân."
          },
          {
            title: "Đón trả nhiều điểm trong phố",
            body: "Dễ chạy tuyến ngắn, đưa đón nhiều điểm trong nội thành hoặc đi công việc bán kính vừa."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên sự lịch sự, kín đáo và cảm giác xe riêng hơn là đi theo kiểu đoàn.",
        points: [
          {
            title: "Không gian riêng cho nhóm ít người",
            body: "So với xe đông chỗ, dòng này giữ cảm giác kín và thoải mái hơn cho khách ít người."
          },
          {
            title: "Dễ xếp xe khi lịch đã rõ",
            body: "Khi lịch đi đã rõ giờ và số người ít, loại xe này thường dễ xếp chuyến và điều xe nhanh."
          }
        ]
      }
    },
    "huyndai-solati": {
      fit: {
        summary: "Đoàn vừa, đưa đón sự kiện, đi lễ hoặc lịch đi tỉnh cần không gian đứng ngồi thoáng hơn xe nhỏ.",
        points: [
          {
            title: "Chuyến đi lễ, đi tỉnh",
            body: "Dòng này hợp các chuyến đi tỉnh, đi lễ hoặc lịch cuối tuần cần đủ chỗ nhưng chưa tới xe khách lớn."
          },
          {
            title: "Chuyến đi cho đoàn vừa",
            body: "Khi số khách rơi vào khoảng giữa, Solati thường là phương án cân bằng giữa thoải mái và chi phí."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên khoang xe rộng, lên xuống thoải mái và giữ nhịp tốt cho nhóm khách 10 đến 16 người.",
        points: [
          {
            title: "Khoang xe thoáng cho chuyến dài",
            body: "Hợp với nhóm đi đường dài hoặc đoàn gia đình nhiều người cần cảm giác ngồi đỡ bí hơn xe nhỏ."
          },
          {
            title: "Lên xuống xe thuận tiện",
            body: "Dễ dùng cho lịch có người lớn tuổi, khách mang đồ hoặc đoàn lên xuống nhiều điểm khác nhau."
          }
        ]
      }
    },
    "huyndai-county": {
      fit: {
        summary: "Đoàn đông vừa, hành hương, cưới hỏi và những tuyến đi tỉnh cần xe khách gọn nhưng đủ chỗ.",
        points: [
          {
            title: "Đoàn vừa đi chung một xe",
            body: "County phù hợp khi đoàn không quá lớn nhưng cần ngồi cùng một xe thay vì tách nhiều xe nhỏ."
          },
          {
            title: "Hành hương, cưới hỏi và tour ngắn",
            body: "Dòng xe này hay hợp với lịch hành hương, cưới hỏi hoặc tour ngắn trong ngày cần xe gọn mà đủ chỗ."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên chở đoàn ổn định, ngồi theo nhóm và giữ chuyến rõ ràng cho lịch đã chốt sẵn.",
        points: [
          {
            title: "Điều phối đoàn theo lịch đã chốt",
            body: "Khi đã rõ số người và giờ xuất phát, loại xe này giúp điều hành chuyến đi nhóm rõ ràng hơn."
          },
          {
            title: "Diện mạo chỉn chu",
            body: "Xe hợp các lịch cần sự chỉn chu vừa phải, không quá nhỏ mà cũng không tạo cảm giác xe đại trà."
          }
        ]
      }
    },
    "huyndai-universe": {
      fit: {
        summary: "Đoàn lớn, tour đường dài, sự kiện công ty và lịch đưa đón đông người cần một xe đủ tải.",
        points: [
          {
            title: "Tour đường dài và chuyến liên tỉnh",
            body: "Những cung đường liên tỉnh hoặc lịch đi nhiều giờ hợp với xe lớn vì giữ nhịp đoàn ổn định hơn."
          },
          {
            title: "Đưa đón đoàn dự sự kiện",
            body: "Đưa đón nhân sự, khách mời hoặc đoàn hội họp sẽ dễ điều phối hơn khi dùng một xe lớn đồng nhất."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên đủ chỗ, chạy đoàn lớn gọn và giảm việc chia khách sang nhiều xe khác nhau.",
        points: [
          {
            title: "Cả đoàn đi chung một xe",
            body: "Universe phù hợp những lịch có đông khách, giúp gom đoàn vào một xe thay vì tách lịch phức tạp."
          },
          {
            title: "Thuận tiện điều xe khi chốt lịch sớm",
            body: "Với dòng xe lớn, chốt trước giờ đi và điểm đón trả càng rõ thì việc điều xe càng chắc và đúng nhịp."
          }
        ]
      }
    },
    "thaco-evergreen": {
      fit: {
        summary: "Đoàn doanh nghiệp, khách sự kiện và nhóm đi tỉnh cần xe 35 chỗ vừa tầm, không quá lớn như 45 chỗ.",
        points: [
          {
            title: "Đưa đón nhân viên và hội nhóm",
            body: "Các chuyến đưa đón nhân viên, hội nhóm hoặc hoạt động nội bộ thường rất hợp với dòng xe 35 chỗ."
          },
          {
            title: "Chuyến liên tỉnh và tour ngắn",
            body: "Xe phù hợp những tuyến liên tỉnh hoặc tour ngắn cần một xe chung cho cả đoàn nhưng vẫn gọn điều phối."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên chỗ ngồi cho đoàn tầm trung, giữ nhịp chuyến đi gọn và phù hợp nhiều kiểu tuyến.",
        points: [
          {
            title: "Sức chứa 35 chỗ cho đoàn vừa",
            body: "Đây là lựa chọn cân bằng khi số khách nhiều hơn xe 29 chỗ nhưng chưa cần đẩy lên 45 chỗ."
          },
          {
            title: "Đoàn vừa vẫn đi chung một xe",
            body: "So với xe 45 chỗ, loại này dễ cân đối hơn khi đoàn không quá đông mà vẫn muốn giữ một xe chung."
          }
        ]
      }
    }
  };

  if (Object.hasOwn(bySlug, slug)) {
    return bySlug[slug];
  }

  if (seatCount <= 7) {
    return {
      fit: {
        summary: "Đi gia đình, sân bay và lịch công việc cần xe nhỏ gọn, dễ chốt giờ và dễ đi nhiều điểm.",
        points: [
          {
            title: "Chuyến gia đình và khách đi riêng",
            body: "Phù hợp lịch gia đình nhỏ, khách đi riêng hoặc những chuyến không cần xe quá nhiều chỗ."
          },
          {
            title: "Đón trả trong phố và sân bay",
            body: "Dễ xoay xở với lịch đón trả trong phố, đi sân bay hoặc di chuyển nhiều điểm trong ngày."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên riêng tư, đúng giờ và cảm giác ngồi thoải mái cho nhóm ít người.",
        points: [
          {
            title: "Diện mạo chỉn chu khi tiếp khách",
            body: "Giữ cảm giác lịch sự và gọn gàng cho lịch công tác, gặp khách hoặc đưa đón cá nhân."
          },
          {
            title: "Dễ xếp xe khi lịch trình đã rõ",
            body: "Khi lịch trình đã rõ, xe nhỏ thường dễ xếp chuyến và giữ giờ hơn."
          }
        ]
      }
    };
  }

  if (seatCount <= 16) {
    return {
      fit: {
        summary: "Đoàn vừa, đi tỉnh, đi lễ hoặc lịch cần khoang xe thoáng hơn xe nhỏ.",
        points: [
          {
            title: "Đoàn vừa đi chung một xe",
            body: "Hợp nhóm khách không quá đông nhưng vẫn muốn đi cùng một xe cho dễ điều hành."
          },
          {
            title: "Chuyến đi lễ và đi tỉnh",
            body: "Dễ dùng cho lịch nội tỉnh, liên tỉnh hoặc các chuyến cuối tuần đi theo nhóm."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên không gian ngồi, lên xuống tiện và giữ chuyến gọn cho nhóm tầm trung.",
        points: [
          {
            title: "Không gian thoáng cho chuyến dài",
            body: "Khi lịch đi nhiều giờ hoặc cần chỗ cho đồ cá nhân, xe 16 chỗ sẽ dễ chịu hơn nhóm xe nhỏ."
          },
          {
            title: "Dễ chốt giờ đón khi rõ số khách",
            body: "Khi đã có số khách tương đối chắc, nhà xe sẽ dễ chốt loại xe này và sắp giờ đón."
          }
        ]
      }
    };
  }

  return {
    fit: {
      summary: "Đoàn đông, tour riêng và các lịch sự kiện cần một xe đủ chỗ, dễ điều phối theo nhóm.",
      points: [
        {
          title: "Chuyến dài hoặc nhiều điểm dừng",
          body: "Những tuyến dài hoặc nhiều điểm dừng sẽ thuận hơn khi đoàn đi cùng một xe lớn."
        },
        {
          title: "Cưới hỏi và sự kiện",
          body: "Dòng xe lớn thường hợp các lịch cần đưa đón tập trung và giữ hình ảnh thống nhất cho cả đoàn."
        }
      ]
    },
    priority: {
      summary: "Ưu tiên gom đoàn gọn, rõ giờ đón trả và hạn chế chia khách sang nhiều xe khác nhau.",
      points: [
        {
          title: "Cả đoàn đi chung một xe",
          body: "Phù hợp các chuyến có đông khách, giúp giữ mọi người cùng một xe và dễ kiểm soát hành trình."
        },
        {
          title: "Điều phối đoàn theo lịch đã chốt",
          body: "Khi giờ đi, điểm đón và số khách đã rõ, việc xếp xe lớn sẽ mạch lạc và chắc chuyến hơn."
        }
      ]
    }
  };
}

function VehicleSuggestionGroup({ title, suggestion, heading: Heading }) {
  return (
    <section aria-label={title} className="vehicle-suggestion-group min-w-0 rounded-2xl bg-slate-100 p-3">
      <div>
        <Heading className="text-xs font-bold uppercase tracking-[0.14em] text-brand-amber">
          {title}
        </Heading>
        <p className="mt-1 text-sm leading-5 text-brand-navy">{suggestion.summary}</p>
      </div>
      <ul className="vehicle-suggestion-points">
        {suggestion.points.map(({ title: pointTitle, body }) => (
          <li key={pointTitle} className="mt-2 border-t border-slate-200 pt-2 text-sm leading-5">
            <p className="font-bold text-brand-navy">{pointTitle}</p>
            <p className="mt-0.5 text-slate-600">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function VehicleOverview({ vehicle, hotline, bookingHref, embedded }) {
  const categoryName = vehicle.categoryName ?? vehicle.category?.name;
  const narrative = getVehicleNarrative(vehicle);
  const Heading = embedded ? "h3" : "h1";
  const GroupHeading = embedded ? "h4" : "h2";

  return (
    <div className="vehicle-info-card flex min-w-0 flex-col">
      {categoryName ? (
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-amber">
          {categoryName}
        </p>
      ) : null}
      <Heading className="mt-1.5 break-words text-3xl font-black leading-tight text-brand-navy sm:text-4xl">{vehicle.name}</Heading>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-brand-navy">
          {vehicle.seatCount} chỗ
        </span>
        {vehicle.isFeatured ? (
          <span className="inline-flex rounded-full bg-brand-sky px-3 py-1 text-xs font-bold text-brand-navy">
            Xe nổi bật
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm leading-5 text-slate-600">
        {vehicle.description || vehicle.shortDescription}
      </p>
      <div className="vehicle-info-pairs mt-3 grid gap-2.5">
        <VehicleSuggestionGroup title="Chuyến đi phù hợp" suggestion={narrative.fit} heading={GroupHeading} />
        <VehicleSuggestionGroup title="Ưu điểm khi chọn xe" suggestion={narrative.priority} heading={GroupHeading} />
      </div>
      <div className="mt-auto flex flex-wrap justify-center gap-2 pt-3">
        <a
          href={`tel:${hotline}`}
          className="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl bg-[#14233c] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#9a5c00]"
        >
          Gọi tư vấn
        </a>
        <Link
          to={bookingHref}
          state={{ prefillBookingVehicle: true }}
          className="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl border border-brand-navy px-4 py-2 text-sm font-bold text-brand-navy transition hover:border-brand-amber hover:text-brand-amber"
        >
          Đặt lịch
        </Link>
      </div>
    </div>
  );
}

export default function VehicleDetailContent({
  vehicle,
  gallery,
  selectedImageUrl,
  onSelectImage,
  hotline,
  bookingHref,
  embedded = false
}) {
  const contactNumber = hotline ?? "0979860498";

  return (
    <div className={`vehicle-detail-content rounded-3xl border border-[#e4d5bb] bg-white/90 p-3 shadow-premium sm:p-5 ${embedded ? "xl:grid" : "mt-8"}`}>
      <section className={`vehicle-detail-main grid gap-5 sm:gap-6 ${embedded ? "items-start xl:items-stretch" : "items-start"}`}>
        <VehiclePhotoGallery
          key={vehicle.slug}
          vehicleName={vehicle.name}
          gallery={gallery}
          selectedImageUrl={selectedImageUrl}
          onSelectImage={onSelectImage}
        />
        <VehicleOverview
          vehicle={vehicle}
          hotline={contactNumber}
          bookingHref={bookingHref}
          embedded={embedded}
        />
      </section>
    </div>
  );
}
